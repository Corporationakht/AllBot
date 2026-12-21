import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { join, isAbsolute } from "node:path";
import { ROOT } from "./config.mjs";
import { getEngine } from "./engines.mjs";
import { cliEnv } from "./security.mjs";
import { resolveCommand } from "./resolve-command.mjs";

export function buildPrompt(bot, history, message) {
  const recent = history.slice(-10)
    .map((h) => `${h.from === "user" ? "User" : bot.name}: ${h.text}`)
    .join("\n");
  return [
    bot.role ? `You are ${bot.name}. ${bot.role}` : `You are ${bot.name}.`,
    "Reply in the same language as the user. Be concise and helpful.",
    recent ? `\nRecent conversation:\n${recent}` : "",
    `\nUser: ${message}`,
  ].join("\n");
}

export function runBot(bot, prompt, { timeoutMs, maxOutputBytes, onChunk } = {}) {
  const engine = getEngine(bot.engine);
  if (!engine) return Promise.reject(new Error(`Unknown engine ${bot.engine}`));

  if (engine.id === "mock") {
    const text = `[mock:${bot.id}] ${prompt.split("\n").at(-1).replace(/^User: /, "")}`;
    onChunk?.(text);
    return Promise.resolve(text);
  }
  if (engine.id === "openai-compatible") {
    return runOpenAiCompatible(bot, prompt, { timeoutMs, onChunk });
  }
  if (!engine.command) {
    return Promise.reject(new Error(`${engine.name} cannot be connected yet. ${engine.login}`));
  }

  const cwd = isAbsolute(bot.workspace) ? bot.workspace : join(ROOT, bot.workspace);
  mkdirSync(cwd, { recursive: true });
  const args = (bot.args || engine.args).map((a) => (a === "{prompt}" ? prompt : a));
  const cmd = resolveCommand(engine.command);
  if (!cmd) return Promise.reject(new Error(`${engine.command} is not installed. ${engine.login}`));
  if (cmd.unsupported) {
    return Promise.reject(new Error(`${engine.name} is installed as ${cmd.file}, which AllBot cannot start without a shell. Reinstall it with npm or its official installer.`));
  }

  return new Promise((resolve, reject) => {
    const child = spawn(cmd.file, [...cmd.prefix, ...args], {
      cwd,
      shell: false,
      env: { ...cliEnv(bot.env || {}), ...cmd.env },
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    });
    let out = "";
    let err = "";
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) { settled = true; child.kill("SIGKILL"); reject(new Error(`Timed out after ${timeoutMs}ms`)); }
    }, timeoutMs || 300000);

    child.stdout.on("data", (buf) => {
      const text = buf.toString("utf8");
      out += text;
      if (out.length > (maxOutputBytes || 1048576)) {
        child.kill("SIGKILL");
        if (!settled) { settled = true; clearTimeout(timer); reject(new Error("Output limit exceeded")); }
        return;
      }
      onChunk?.(text);
    });
    child.stderr.on("data", (buf) => { err = (err + buf.toString("utf8")).slice(-4000); });
    child.on("error", (e) => {
      if (!settled) {
        settled = true; clearTimeout(timer);
        reject(new Error(e.code === "ENOENT"
          ? `${engine.command} is not installed. ${engine.login}`
          : e.message));
      }
    });
    child.on("close", (code) => {
      if (settled) return;
      settled = true; clearTimeout(timer);
      if (code === 0) resolve(out.trim());
      else reject(new Error(`${engine.name} exited with code ${code}. ${err.trim().slice(-500)}`));
    });
  });
}

async function runOpenAiCompatible(bot, prompt, { timeoutMs, onChunk }) {
  const base = process.env.ALLBOT_API_BASE_URL;
  const key = process.env.ALLBOT_API_KEY;
  const model = bot.model || process.env.ALLBOT_API_MODEL;
  if (!base || !key || !model) {
    throw new Error("Set ALLBOT_API_BASE_URL, ALLBOT_API_KEY and ALLBOT_API_MODEL (or bot.model).");
  }
  const res = await fetch(`${base.replace(/\/$/, "")}/chat/completions`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify({ model, messages: [{ role: "user", content: prompt }] }),
    signal: AbortSignal.timeout(timeoutMs || 300000),
  });
  if (!res.ok) throw new Error(`API error ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  const text = data.choices?.[0]?.message?.content || "";
  onChunk?.(text);
  return text;
}

export function checkEngine(engine) {
  if (!engine.command) {
    return Promise.resolve({ id: engine.id, installed: engine.id === "mock", version: null });
  }
  const cmd = resolveCommand(engine.command);
  if (!cmd) return Promise.resolve({ id: engine.id, installed: false, version: null });
  if (cmd.unsupported) return Promise.resolve({ id: engine.id, installed: true, version: null, runnable: false });
  return new Promise((resolve) => {
    const child = spawn(cmd.file, [...cmd.prefix, ...engine.versionArgs], {
      shell: false, stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, ...cmd.env }, windowsHide: true,
    });
    let out = "";
    const timer = setTimeout(() => { child.kill("SIGKILL"); resolve({ id: engine.id, installed: true, version: null }); }, 5000);
    child.stdout.on("data", (b) => { out += b.toString("utf8"); });
    child.stderr.on("data", (b) => { out += b.toString("utf8"); });
    child.on("error", () => { clearTimeout(timer); resolve({ id: engine.id, installed: false, version: null }); });
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ id: engine.id, installed: code === 0, version: out.trim().split("\n")[0] || null });
    });
  });
}
