// MCP management: one registry in AllBot, synced into each engine's
// official MCP config format. Secrets stay in the local AllBot store
// (mode 0600) and in the engine config files AllBot writes on this
// device; they are masked in API responses and never exported.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync, copyFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, dirname } from "node:path";
import { ENGINES } from "./engines.mjs";

export const MCP_CATALOG = [
  { id: "filesystem", name: "Filesystem", help: "Read/write files in folders you allow. Edit the folder path after adding.",
    server: { transport: "stdio", command: "npx", args: ["-y", "@modelcontextprotocol/server-filesystem", "."] } },
  { id: "github", name: "GitHub", help: "GitHub repos, issues, PRs. Set GITHUB_PERSONAL_ACCESS_TOKEN in env after adding.",
    server: { transport: "stdio", command: "npx", args: ["-y", "@modelcontextprotocol/server-github"],
      env: { GITHUB_PERSONAL_ACCESS_TOKEN: "" } } },
  { id: "fetch", name: "Fetch", help: "Fetch web pages as markdown for the model.",
    server: { transport: "stdio", command: "uvx", args: ["mcp-server-fetch"] } },
  { id: "memory", name: "Memory", help: "Knowledge-graph memory that persists across sessions.",
    server: { transport: "stdio", command: "npx", args: ["-y", "@modelcontextprotocol/server-memory"] } },
  { id: "sequential-thinking", name: "Sequential Thinking", help: "Structured step-by-step reasoning tool.",
    server: { transport: "stdio", command: "npx", args: ["-y", "@modelcontextprotocol/server-sequential-thinking"] } },
  { id: "playwright", name: "Playwright", help: "Browser automation via Microsoft Playwright MCP.",
    server: { transport: "stdio", command: "npx", args: ["-y", "@playwright/mcp@latest"] } },
  { id: "context7", name: "Context7", help: "Up-to-date library documentation (remote HTTP).",
    server: { transport: "http", url: "https://mcp.context7.com/mcp" } },
  { id: "deepwiki", name: "DeepWiki", help: "Ask questions about public GitHub repos (remote HTTP).",
    server: { transport: "http", url: "https://mcp.deepwiki.com/mcp" } },
];

const slug = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const strMap = (v) => {
  const out = {};
  if (v && typeof v === "object" && !Array.isArray(v))
    for (const [k, val] of Object.entries(v)) if (val != null) out[String(k)] = String(val);
  return out;
};

export function normalizeMcpServer(input = {}, existing = {}) {
  const name = String(input.name ?? existing.name ?? "").trim();
  if (!name) throw new Error("MCP server needs a name");
  const id = existing.id || slug(name);
  if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) throw new Error(`Invalid MCP server name: ${name}`);
  let transport = String(input.transport ?? input.type ?? existing.transport ?? "stdio").toLowerCase();
  if (transport === "local") transport = "stdio";
  if (transport === "remote" || transport === "streamable-http") transport = "http";
  if (!["stdio", "http", "sse"].includes(transport))
    throw new Error(`MCP transport must be stdio, http, or sse, got: ${transport}`);
  const server = { ...existing, id, name, transport,
    enabled: input.enabled ?? existing.enabled ?? false,
    approvedRun: input.approvedRun ?? existing.approvedRun ?? false };
  if (transport === "stdio") {
    server.command = String(input.command ?? existing.command ?? "").trim();
    if (!server.command) throw new Error(`MCP server "${name}" needs a command`);
    const args = input.args ?? existing.args ?? [];
    server.args = (Array.isArray(args) ? args : String(args).split(/\s+/).filter(Boolean)).map(String);
    server.env = { ...(existing.env || {}), ...strMap(input.env) };
    delete server.url; delete server.headers;
  } else {
    server.url = String(input.url ?? input.serverUrl ?? input.httpUrl ?? existing.url ?? "").trim();
    let u; try { u = new URL(server.url); } catch { throw new Error(`MCP server "${name}" needs a valid URL`); }
    if (!["http:", "https:"].includes(u.protocol)) throw new Error("MCP URL must be http(s)");
    server.headers = { ...(existing.headers || {}), ...strMap(input.headers) };
    delete server.command; delete server.args; delete server.env;
  }
  return server;
}

// Parse standard { "mcpServers": { name: {...} } } (also bare map /
// OpenCode { "mcp": {...} }). Imported servers start disabled and
// unapproved: importing must never auto-run a local command.
export function parseMcpImport(data) {
  const root = typeof data === "string" ? JSON.parse(data) : data;
  const map = root?.mcpServers || root?.mcp || root;
  if (!map || typeof map !== "object" || Array.isArray(map))
    throw new Error('Expected JSON like { "mcpServers": { "name": { "command": "...", "args": [] } } }');
  const out = [];
  for (const [name, cfg] of Object.entries(map)) {
    if (!cfg || typeof cfg !== "object") continue;
    const input = { name, enabled: false, approvedRun: false };
    if (Array.isArray(cfg.command)) { // OpenCode local form
      input.transport = "stdio"; input.command = cfg.command[0];
      input.args = cfg.command.slice(1); input.env = cfg.environment || cfg.env;
    } else if (cfg.command) {
      input.transport = "stdio"; input.command = cfg.command;
      input.args = cfg.args || []; input.env = cfg.env;
    } else {
      input.transport = cfg.type === "sse" ? "sse" : "http";
      input.url = cfg.url || cfg.serverUrl || cfg.httpUrl;
      input.headers = cfg.headers;
    }
    out.push(normalizeMcpServer(input));
  }
  if (!out.length) throw new Error("No MCP servers found in that JSON");
  return out;
}

export function publicMcpServer(s) {
  const { env, headers, ...rest } = s;
  return { ...rest,
    envKeys: Object.keys(env || {}), headerKeys: Object.keys(headers || {}),
    lastTest: s.lastTest ? { at: s.lastTest.at, ok: s.lastTest.ok,
      serverInfo: s.lastTest.serverInfo, error: s.lastTest.error,
      tools: (s.lastTest.tools || []).map((t) => t.name),
      resources: (s.lastTest.resources || []).length,
      prompts: (s.lastTest.prompts || []).map((p) => p.name) } : null };
}

// ---- MCP client (test connection / list tools, resources, prompts) ----
const INIT = { protocolVersion: "2025-03-26", capabilities: {},
  clientInfo: { name: "AllBot", version: "1.0.1" } };

async function rpcStdio(server, timeoutMs) {
  return new Promise((resolve, reject) => {
    const child = spawn(server.command, server.args || [], {
      env: { ...process.env, ...(server.env || {}) }, stdio: ["pipe", "pipe", "pipe"] });
    let buf = "", stderr = "", nextId = 1;
    const pending = new Map();
    const timer = setTimeout(() => done(new Error(`MCP stdio test timed out after ${timeoutMs}ms`)), timeoutMs);
    let finished = false;
    const done = (err, val) => { if (finished) return; finished = true;
      clearTimeout(timer); try { child.kill(); } catch {} err ? reject(err) : resolve(val); };
    child.on("error", (e) => done(new Error(`Cannot start "${server.command}": ${e.message}`)));
    child.stderr.on("data", (d) => { stderr = (stderr + d).slice(-2000); });
    child.stdout.on("data", (d) => {
      buf += d;
      let i;
      while ((i = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        if (!line) continue;
        let msg; try { msg = JSON.parse(line); } catch { continue; }
        if (msg.id != null && pending.has(msg.id)) {
          const p = pending.get(msg.id); pending.delete(msg.id);
          msg.error ? p.reject(new Error(msg.error.message || "MCP error")) : p.resolve(msg.result);
        }
      }
    });
    child.on("exit", (code) => { if (!finished)
      done(new Error(`MCP server exited (code ${code})${stderr ? ": " + stderr.trim().slice(-300) : ""}`)); });
    const call = (method, params) => new Promise((res, rej) => {
      const id = nextId++; pending.set(id, { resolve: res, reject: rej });
      child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
    });
    (async () => {
      const init = await call("initialize", INIT);
      child.stdin.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n");
      const list = async (method, key) => { try { return (await call(method, {}))?.[key] || []; } catch { return []; } };
      done(null, { serverInfo: init?.serverInfo || null,
        tools: await list("tools/list", "tools"),
        resources: await list("resources/list", "resources"),
        prompts: await list("prompts/list", "prompts") });
    })().catch(done);
  });
}

function parseRpcBody(text) {
  const trimmed = text.trim();
  if (!trimmed) return null;
  try { return JSON.parse(trimmed); } catch {}
  // Streamable HTTP may answer as SSE: take the last data: JSON line.
  let last = null;
  for (const line of trimmed.split(/\r?\n/))
    if (line.startsWith("data:")) { try { last = JSON.parse(line.slice(5).trim()); } catch {} }
  return last;
}

async function rpcHttp(server, timeoutMs, fetchImpl) {
  let nextId = 1, sessionId = null;
  const call = async (method, params, notify = false) => {
    const body = { jsonrpc: "2.0", method, params, ...(notify ? {} : { id: nextId++ }) };
    const r = await fetchImpl(server.url, { method: "POST",
      signal: AbortSignal.timeout(timeoutMs),
      headers: { "content-type": "application/json",
        accept: "application/json, text/event-stream",
        ...(server.headers || {}), ...(sessionId ? { "mcp-session-id": sessionId } : {}) },
      body: JSON.stringify(body) });
    sessionId = r.headers.get?.("mcp-session-id") || sessionId;
    const text = await r.text();
    if (notify) return null;
    if (!r.ok) throw new Error(`MCP HTTP ${r.status}: ${text.slice(0, 200)}`);
    const msg = parseRpcBody(text);
    if (msg?.error) throw new Error(msg.error.message || "MCP error");
    return msg?.result;
  };
  const init = await call("initialize", INIT);
  await call("notifications/initialized", {}, true).catch(() => {});
  const list = async (method, key) => { try { return (await call(method, {}))?.[key] || []; } catch { return []; } };
  return { serverInfo: init?.serverInfo || null,
    tools: await list("tools/list", "tools"),
    resources: await list("resources/list", "resources"),
    prompts: await list("prompts/list", "prompts") };
}

export async function testMcpServer(server, options = {}) {
  const timeoutMs = options.timeoutMs || 15000;
  const at = new Date().toISOString();
  try {
    const r = server.transport === "stdio"
      ? await rpcStdio(server, timeoutMs)
      : await rpcHttp(server, timeoutMs, options.fetchImpl || fetch);
    return { at, ok: true, ...r,
      tools: (r.tools || []).map((t) => ({ name: t.name, description: t.description || "" })),
      resources: (r.resources || []).map((x) => ({ uri: x.uri, name: x.name || "" })),
      prompts: (r.prompts || []).map((p) => ({ name: p.name, description: p.description || "" })) };
  } catch (e) {
    return { at, ok: false, error: e.message, tools: [], resources: [], prompts: [] };
  }
}

// ---- Sync into engine config files ----
const std = (s) => s.transport === "stdio"
  ? { command: s.command, args: s.args || [], ...(Object.keys(s.env || {}).length ? { env: s.env } : {}) }
  : { url: s.url, ...(Object.keys(s.headers || {}).length ? { headers: s.headers } : {}) };

// engineId -> { path(home), key, format(server) } ; absent = unsupported.
export const MCP_TARGETS = {
  "claude-code": { path: (h) => join(h, ".claude.json"), key: "mcpServers",
    format: (s) => s.transport === "stdio" ? std(s)
      : { type: s.transport, url: s.url, ...(Object.keys(s.headers || {}).length ? { headers: s.headers } : {}) } },
  "codex": { path: (h) => join(h, ".codex", "config.toml"), toml: true },
  "gemini-cli": { path: (h) => join(h, ".gemini", "settings.json"), key: "mcpServers",
    format: (s) => s.transport === "stdio" ? std(s)
      : { httpUrl: s.url, ...(Object.keys(s.headers || {}).length ? { headers: s.headers } : {}) } },
  "antigravity": { path: (h) => join(h, ".gemini", "antigravity", "mcp_config.json"), key: "mcpServers",
    format: (s) => s.transport === "stdio" ? std(s) : { serverUrl: s.url } },
  "copilot": { path: (h) => join(h, ".copilot", "mcp-config.json"), key: "mcpServers",
    format: (s) => s.transport === "stdio"
      ? { type: "local", command: s.command, args: s.args || [], env: s.env || {}, tools: ["*"] }
      : { type: "http", url: s.url, headers: s.headers || {}, tools: ["*"] } },
  "cursor": { path: (h) => join(h, ".cursor", "mcp.json"), key: "mcpServers", format: std },
  "opencode": { path: (h) => join(h, ".config", "opencode", "opencode.json"), key: "mcp",
    format: (s) => s.transport === "stdio"
      ? { type: "local", command: [s.command, ...(s.args || [])],
          ...(Object.keys(s.env || {}).length ? { environment: s.env } : {}), enabled: true }
      : { type: "remote", url: s.url,
          ...(Object.keys(s.headers || {}).length ? { headers: s.headers } : {}), enabled: true } },
  "qwen-code": { path: (h) => join(h, ".qwen", "settings.json"), key: "mcpServers",
    format: (s) => s.transport === "stdio" ? std(s)
      : { httpUrl: s.url, ...(Object.keys(s.headers || {}).length ? { headers: s.headers } : {}) } },
  "kimi-code": { path: (h) => join(h, ".kimi", "mcp.json"), key: "mcpServers", format: std },
  "cline": { path: (h) => join(h, ".cline", "data", "settings", "cline_mcp_settings.json"),
    key: "mcpServers",
    format: (s) => ({ ...std(s), disabled: false, autoApprove: [] }) },
  "kiro": { path: (h) => join(h, ".kiro", "settings", "mcp.json"), key: "mcpServers", format: std },
  "amp": { path: (h) => join(h, ".config", "amp", "settings.json"), key: "amp.mcpServers", format: std },
  "crush": { path: (h) => join(h, ".config", "crush", "crush.json"), key: "mcp",
    format: (s) => s.transport === "stdio"
      ? { type: "stdio", command: s.command, args: s.args || [], env: s.env || {} }
      : { type: "http", url: s.url, headers: s.headers || {} } },
};

export function mcpEngineStatus() {
  return ENGINES.map((e) => ({ engine: e.id, name: e.name,
    supported: !!MCP_TARGETS[e.id],
    note: MCP_TARGETS[e.id] ? "AllBot syncs MCP config for this engine."
      : "No MCP config AllBot can write for this engine yet; MCP servers selected for its bots will not reach it." }));
}

function backupFile(path) {
  if (!existsSync(path)) return null;
  const dest = `${path}.allbot-backup-${new Date().toISOString().replace(/[:.]/g, "-")}`;
  copyFileSync(path, dest);
  return dest;
}

const tomlStr = (v) => JSON.stringify(String(v));
function codexToml(servers) {
  let out = "";
  for (const s of servers) {
    out += `\n[mcp_servers.${s.id}]\n`;
    if (s.transport === "stdio") {
      out += `command = ${tomlStr(s.command)}\n`;
      out += `args = [${(s.args || []).map(tomlStr).join(", ")}]\n`;
      const env = Object.entries(s.env || {});
      if (env.length) out += `\n[mcp_servers.${s.id}.env]\n` +
        env.map(([k, v]) => `${k} = ${tomlStr(v)}`).join("\n") + "\n";
    } else {
      out += `url = ${tomlStr(s.url)}\n`;
      const hdrs = Object.entries(s.headers || {});
      if (hdrs.length) out += `http_headers = { ${hdrs.map(([k, v]) => `${tomlStr(k)} = ${tomlStr(v)}`).join(", ")} }\n`;
    }
  }
  return out;
}
function stripTomlManaged(text, names) {
  if (!names.length) return text;
  const lines = text.split(/\r?\n/), kept = [];
  let skip = false;
  for (const line of lines) {
    const m = line.match(/^\s*\[([^\]]+)\]\s*$/);
    if (m) skip = names.some((n) => m[1] === `mcp_servers.${n}` || m[1].startsWith(`mcp_servers.${n}.`));
    if (!skip) kept.push(line);
  }
  return kept.join("\n").replace(/\n{3,}/g, "\n\n");
}

// Write the union of enabled servers selected by bots on each engine.
// Other user config keys/servers are preserved; previously AllBot-managed
// names that are no longer selected are removed. Backs up before writing.
export function syncMcpConfigs(servers, bots, options = {}) {
  const home = options.homeDir || process.env.ALLBOT_MCP_HOME || homedir();
  const managed = { ...(options.managed || {}) };
  const byId = new Map(servers.map((s) => [s.id, s]));
  const results = [];
  for (const engine of ENGINES) {
    const target = MCP_TARGETS[engine.id];
    const wantedIds = [...new Set(bots.filter((b) => b.engine === engine.id)
      .flatMap((b) => b.mcpServers || []))]
      .filter((id) => byId.get(id)?.enabled);
    if (!target) {
      if (wantedIds.length) results.push({ engine: engine.id, supported: false,
        servers: wantedIds, note: "Engine has no MCP config AllBot can write; selection kept in AllBot only." });
      continue;
    }
    if (!wantedIds.length && !(managed[engine.id] || []).length) continue;
    const path = target.path(home);
    try {
      const wanted = wantedIds.map((id) => byId.get(id));
      const backup = backupFile(path);
      mkdirSync(dirname(path), { recursive: true });
      if (target.toml) {
        const existing = existsSync(path) ? readFileSync(path, "utf8") : "";
        const kept = stripTomlManaged(existing, managed[engine.id] || []);
        writeFileSync(path, (kept.trimEnd() + "\n" + codexToml(wanted)).trimStart(),
          { mode: 0o600 });
      } else {
        let cfg = {};
        if (existsSync(path)) {
          const raw = readFileSync(path, "utf8").trim();
          if (raw) { try { cfg = JSON.parse(raw); }
            catch { throw new Error(`${path} is not valid JSON; left untouched (backup: ${backup})`); } }
        }
        cfg[target.key] = { ...(cfg[target.key] || {}) };
        for (const name of managed[engine.id] || [])
          if (!wantedIds.includes(name)) delete cfg[target.key][name];
        for (const s of wanted) cfg[target.key][s.id] = target.format(s);
        writeFileSync(path, JSON.stringify(cfg, null, 2) + "\n", { mode: 0o600 });
      }
      managed[engine.id] = wantedIds;
      results.push({ engine: engine.id, supported: true, path, servers: wantedIds, backup });
    } catch (e) {
      results.push({ engine: engine.id, supported: true, path, servers: wantedIds, error: e.message });
    }
  }
  return { results, managed, at: new Date().toISOString() };
}
