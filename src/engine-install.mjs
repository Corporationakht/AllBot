import { spawn } from "node:child_process";
import { resolveNpm } from "./resolve-command.mjs";

const running = new Map();

export function isInstalling(id) {
  return running.has(id);
}

export function installEngine(engine, { onProgress, timeoutMs = 15 * 60 * 1000, resolve = resolveNpm } = {}) {
  const pkg = engine?.install?.npm;
  if (!pkg) return Promise.reject(new Error(`${engine?.name || "This engine"} has no one-click install. See ${engine?.docs || "its docs"}.`));
  if (running.has(engine.id)) return Promise.reject(new Error(`${engine.name} is already being installed.`));
  const npm = resolve();
  if (!npm) {
    return Promise.reject(new Error("Node.js is not installed. Install it from https://nodejs.org, restart AllBot, then try again."));
  }

  const job = new Promise((done, fail) => {
    const args = [...npm.prefix, "install", "-g", "--no-audit", "--no-fund", "--loglevel=http", pkg];
    onProgress?.({ stage: "start", message: `npm install -g ${pkg}` });
    const child = spawn(npm.file, args, {
      shell: false, windowsHide: true, stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, ...npm.env, npm_config_update_notifier: "false" },
    });
    let tail = "";
    const timer = setTimeout(() => child.kill("SIGKILL"), timeoutMs);
    const onData = (buf) => {
      for (const line of buf.toString("utf8").split(/\r?\n/)) {
        const text = line.trim();
        if (!text) continue;
        tail = (tail + "\n" + text).slice(-2000);
        onProgress?.({ stage: "log", message: text.slice(0, 300) });
      }
    };
    child.stdout.on("data", onData);
    child.stderr.on("data", onData);
    child.on("error", (e) => { clearTimeout(timer); fail(e); });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0) done({ ok: true, package: pkg });
      else fail(new Error(`npm exited with code ${code}. ${tail.trim().split("\n").slice(-3).join(" ")}`));
    });
  }).finally(() => running.delete(engine.id));
  running.set(engine.id, job);
  return job;
}
