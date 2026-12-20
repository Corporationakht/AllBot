#!/usr/bin/env node
// AllBot OS smoke test — zero dependencies, runs on Windows/macOS/Linux.
//
// What it does (read-only against your real data):
//   1. Checks the runtime: Node.js >= 20, platform/arch reported.
//   2. Checks the repo layout the server needs is present.
//   3. Boots the real server (src/server.mjs) on 127.0.0.1 with a random
//      free port and a throwaway ALLBOT_DATA_DIR, in local/demo mode
//      (CLERK_* stripped from the child env so results are deterministic
//      on every machine — your shell env is not modified).
//   4. Probes HTTP: /api/health, /, static assets, /api/bots,
//      /api/config, /api/engines, and a 404 for an unknown path.
//   5. Reports which provider CLIs are on PATH (informational only —
//      a missing CLI is never a smoke failure; AllBot itself is fine
//      without any of them, bots just can't answer until one is set up).
//   6. Kills the server and deletes the temp data dir.
//
// Usage:
//   node scripts/smoke/smoke.mjs            # human-readable report
//   node scripts/smoke/smoke.mjs --json     # machine-readable report
//   node scripts/smoke/smoke.mjs --engines  # also run `<cli> --version`
//   node scripts/smoke/smoke.mjs --keep     # keep the temp data dir
//   ALLBOT_SMOKE_PORT=8899 node scripts/smoke/smoke.mjs
//
// Exit code: 0 = all checks passed, 1 = at least one check failed.
// See docs/DEVICE-TESTING.md for the full device/OS test matrix.

import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import net from "node:net";
import os from "node:os";
import { delimiter, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const args = new Set(process.argv.slice(2));
const JSON_OUT = args.has("--json");
const CHECK_ENGINE_VERSIONS = args.has("--engines");
const KEEP_TMP = args.has("--keep");

// Provider CLIs AllBot can drive (mirrors src/engines.mjs commands).
const ENGINE_CLIS = [
  ["claude", "Claude Code"], ["codex", "Muse"], ["muse", "Meta Muse"],
  ["agy", "Antigravity CLI"], ["gemini", "Gemini CLI"], ["copilot", "GitHub Copilot CLI"],
  ["grok", "Grok Build"], ["agent", "Cursor Agent CLI"], ["opencode", "OpenCode"],
  ["qwen", "Qwen Code"], ["kimi", "Kimi Code CLI"], ["amp", "Amp"],
  ["kiro-cli", "Kiro CLI"], ["crush", "Crush"], ["goose", "Goose"],
  ["cline", "Cline CLI"], ["aider", "Aider"], ["ollama", "Ollama (local)"],
];

const results = [];
function record(status, name, detail = "") {
  results.push({ status, name, detail });
  if (!JSON_OUT) {
    const mark = status === "pass" ? "PASS" : status === "fail" ? "FAIL" : "INFO";
    console.log(`[${mark}] ${name}${detail ? ` — ${detail}` : ""}`);
  }
}
const pass = (name, detail) => record("pass", name, detail);
const fail = (name, detail) => record("fail", name, detail);
const info = (name, detail) => record("info", name, detail);

function freePort() {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
}

async function get(origin, path, timeoutMs = 5000) {
  const res = await fetch(`${origin}${path}`, {
    signal: AbortSignal.timeout(timeoutMs),
    redirect: "manual",
  });
  const body = await res.text();
  return { status: res.status, type: res.headers.get("content-type") || "", body };
}

function onPath(command) {
  const exts = process.platform === "win32"
    ? (process.env.PATHEXT || ".EXE;.CMD;.BAT;.COM").split(";")
    : [""];
  for (const dir of (process.env.PATH || "").split(delimiter)) {
    if (!dir) continue;
    for (const ext of exts) {
      const candidate = join(dir, command + ext.toLowerCase());
      const candidateUpper = join(dir, command + ext);
      if (existsSync(candidate) || existsSync(candidateUpper)) return candidate;
    }
  }
  return null;
}

async function main() {
  const started = Date.now();
  if (!JSON_OUT) {
    console.log("AllBot smoke test");
    console.log(`  OS:      ${os.type()} ${os.release()} (${process.platform}/${process.arch})`);
    console.log(`  Node:    ${process.version} (${process.execPath})`);
    console.log(`  Repo:    ${ROOT}`);
    console.log("");
  }
  info("platform", `${os.type()} ${os.release()} ${process.platform}/${process.arch}`);

  // 1. Runtime
  const nodeMajor = Number(process.versions.node.split(".")[0]);
  if (nodeMajor >= 20) pass("node >= 20", process.version);
  else fail("node >= 20", `${process.version} is too old — install Node.js 20+`);

  // 2. Repo layout
  const required = [
    "package.json", "src/server.mjs", "src/config.mjs", "src/engines.mjs",
    "public/index.html", "public/style.css", "public/app.js",
    "public/manifest.webmanifest", "public/icons/icon-512.png",
    "config/allbot.config.example.json",
  ];
  for (const rel of required) {
    const p = join(ROOT, rel);
    if (existsSync(p) && statSync(p).size > 0) pass(`file ${rel}`);
    else fail(`file ${rel}`, "missing or empty");
  }

  // Config the server will boot with (real config wins, else example).
  const realConfig = join(ROOT, "config/allbot.config.json");
  const configPath = existsSync(realConfig)
    ? realConfig : join(ROOT, "config/allbot.config.example.json");
  try {
    const cfg = JSON.parse(readFileSync(configPath, "utf8"));
    if (Array.isArray(cfg.bots) && cfg.bots.length > 0) {
      pass("config parses", `${configPath === realConfig ? "config/allbot.config.json" : "example config"}: ${cfg.bots.length} bot(s): ${cfg.bots.map((b) => b.id).join(", ")}`);
    } else fail("config parses", "bots array missing/empty");
  } catch (e) {
    fail("config parses", e.message);
  }

  // 3. Boot the real server, isolated.
  const port = Number(process.env.ALLBOT_SMOKE_PORT || (await freePort()));
  const origin = `http://127.0.0.1:${port}`;
  const dataDir = mkdtempSync(join(os.tmpdir(), "allbot-smoke-"));
  const env = { ...process.env, HOST: "127.0.0.1", PORT: String(port), ALLBOT_DATA_DIR: dataDir };
  // Deterministic local/demo mode regardless of the tester's shell.
  for (const key of Object.keys(env)) if (key.startsWith("CLERK_")) delete env[key];

  const child = spawn(process.execPath, [join(ROOT, "src/server.mjs")], {
    cwd: ROOT, env, stdio: ["ignore", "pipe", "pipe"], windowsHide: true,
  });
  let serverLog = "";
  child.stdout.on("data", (c) => { serverLog = (serverLog + c).slice(-4000); });
  child.stderr.on("data", (c) => { serverLog = (serverLog + c).slice(-4000); });
  let childExited = null;
  child.once("exit", (code) => { childExited = code; });

  try {
    // Wait for health (up to 15 s).
    let healthy = false;
    const deadline = Date.now() + 15000;
    while (Date.now() < deadline && childExited === null) {
      try {
        const r = await get(origin, "/api/health", 2000);
        if (r.status === 200) { healthy = true; break; }
      } catch { /* not up yet */ }
      await new Promise((r) => setTimeout(r, 250));
    }
    if (healthy) pass("server boots + /api/health", origin);
    else {
      fail("server boots + /api/health",
        childExited !== null ? `server exited with code ${childExited}` : "no 200 within 15s");
      if (serverLog.trim()) info("server output", serverLog.trim().split("\n").slice(-5).join(" | "));
      return finish(started);
    }

    // 4. HTTP probes
    const health = JSON.parse((await get(origin, "/api/health")).body);
    if (health.ok === true && typeof health.bots === "number") {
      pass("/api/health body", `ok=true bots=${health.bots}`);
    } else fail("/api/health body", JSON.stringify(health).slice(0, 200));

    const home = await get(origin, "/");
    if (home.status === 200 && /allbot/i.test(home.body)) {
      pass("GET / serves the UI", `${home.body.length} bytes, ${home.type}`);
    } else fail("GET / serves the UI", `status ${home.status}`);

    for (const asset of ["/style.css", "/app.js", "/manifest.webmanifest", "/icons/icon-512.png"]) {
      const r = await get(origin, asset);
      if (r.status === 200 && r.body.length > 0) pass(`GET ${asset}`, r.type);
      else fail(`GET ${asset}`, `status ${r.status}`);
    }
    try {
      const manifest = JSON.parse((await get(origin, "/manifest.webmanifest")).body);
      if (manifest.name || manifest.short_name) pass("PWA manifest parses", manifest.name || manifest.short_name);
      else fail("PWA manifest parses", "no name/short_name");
    } catch (e) { fail("PWA manifest parses", e.message); }

    const botsRes = await get(origin, "/api/bots");
    try {
      const bots = JSON.parse(botsRes.body);
      if (botsRes.status === 200 && Array.isArray(bots) && bots.length > 0 && bots[0].id) {
        pass("GET /api/bots", bots.map((b) => `${b.id}(${b.engine})`).join(", "));
      } else fail("GET /api/bots", `status ${botsRes.status}: ${botsRes.body.slice(0, 200)}`);
    } catch { fail("GET /api/bots", `status ${botsRes.status}, non-JSON body`); }

    const cfgRes = await get(origin, "/api/config");
    if (cfgRes.status === 200) pass("GET /api/config", "auth config served (local/demo mode in smoke)");
    else fail("GET /api/config", `status ${cfgRes.status}`);

    const enginesRes = await get(origin, "/api/engines");
    if (enginesRes.status === 200) {
      let detail = "";
      try {
        const parsed = JSON.parse(enginesRes.body);
        const list = Array.isArray(parsed) ? parsed : parsed.engines;
        if (Array.isArray(list)) detail = `${list.length} engines registered`;
      } catch { /* detail stays empty */ }
      pass("GET /api/engines", detail);
    } else fail("GET /api/engines", `status ${enginesRes.status}`);

    const missing = await get(origin, "/definitely-not-a-real-file.txt");
    if (missing.status === 404) pass("unknown path -> 404");
    else fail("unknown path -> 404", `status ${missing.status}`);

    // 5. Provider CLIs on PATH (informational).
    const found = [];
    for (const [command, label] of ENGINE_CLIS) {
      const path = onPath(command);
      if (!path) continue;
      let detail = path;
      if (CHECK_ENGINE_VERSIONS) {
        const run = spawnSync(command, ["--version"], {
          encoding: "utf8", timeout: 5000, windowsHide: true,
          shell: process.platform === "win32",
        });
        const firstLine = `${run.stdout || ""}${run.stderr || ""}`.trim().split("\n")[0];
        detail = firstLine ? `${firstLine} (${path})` : `no --version output (${path})`;
      }
      found.push(label);
      info(`engine CLI: ${label}`, detail);
    }
    if (found.length === 0) {
      info("engine CLIs", "none on PATH — server is fine, but install + sign in to a provider CLI before chatting (see docs/ENGINES.md)");
    } else {
      info("engine CLIs", `${found.length} on PATH: ${found.join(", ")} (sign-in state not checked; run: npm run check-engines)`);
    }
  } finally {
    if (childExited === null) {
      child.kill();
      await Promise.race([
        new Promise((r) => child.once("exit", r)),
        new Promise((r) => setTimeout(r, 3000)),
      ]);
      if (childExited === null) child.kill("SIGKILL");
    }
    if (KEEP_TMP) info("temp data dir kept", dataDir);
    else rmSync(dataDir, { recursive: true, force: true });
  }
  return finish(started);
}

function finish(started) {
  const failed = results.filter((r) => r.status === "fail");
  const passed = results.filter((r) => r.status === "pass").length;
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  if (JSON_OUT) {
    console.log(JSON.stringify({
      ok: failed.length === 0, passed, failed: failed.length,
      platform: `${process.platform}/${process.arch}`, node: process.version,
      seconds: Number(seconds), results,
    }, null, 2));
  } else {
    console.log("");
    console.log(failed.length === 0
      ? `SMOKE OK — ${passed} checks passed in ${seconds}s`
      : `SMOKE FAILED — ${failed.length} failing, ${passed} passed in ${seconds}s`);
  }
  process.exitCode = failed.length === 0 ? 0 : 1;
}

main().catch((e) => {
  fail("smoke runner", e.stack || e.message);
  finish(Date.now());
});
