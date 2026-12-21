import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { resolveCommand } from "../src/resolve-command.mjs";
import { installEngine } from "../src/engine-install.mjs";
import { getEngine } from "../src/engines.mjs";

const NODE_SHIM = `@ECHO off
IF EXIST "%dp0%\\node.exe" (
  SET "_prog=%dp0%\\node.exe"
) ELSE (
  SET "_prog=node"
)
endLocal & goto #_undefined_# 2>NUL || title %COMSPEC% & "%_prog%"  "%dp0%\\node_modules\\@openai\\codex\\bin\\codex.js" %*
`;
const EXE_SHIM = `@ECHO off
"%dp0%\\node_modules\\@opencode\\cli\\bin\\opencode.exe"   %*
`;

function binDir() {
  const dir = mkdtempSync(join(tmpdir(), "allbot-bin-"));
  writeFileSync(join(dir, "node.exe"), "");
  writeFileSync(join(dir, "codex.cmd"), NODE_SHIM);
  writeFileSync(join(dir, "opencode.cmd"), EXE_SHIM);
  writeFileSync(join(dir, "odd.cmd"), "@ECHO off\r\ncall something %*\r\n");
  writeFileSync(join(dir, "real.exe"), "");
  return dir;
}

test("Windows: npm node shim runs the JS entry with node, not node.exe alone", () => {
  const dir = binDir();
  const r = resolveCommand("codex", { env: { PATH: dir }, platform: "win32" });
  assert.equal(r.file, join(dir, "node.exe"));
  assert.deepEqual(r.prefix, [join(dir, "node_modules", "@openai", "codex", "bin", "codex.js")]);
});

test("Windows: exe shim and plain exe run directly, unknown shim is flagged", () => {
  const dir = binDir();
  const env = { PATH: dir };
  assert.equal(resolveCommand("opencode", { env, platform: "win32" }).file,
    join(dir, "node_modules", "@opencode", "cli", "bin", "opencode.exe"));
  assert.equal(resolveCommand("real", { env, platform: "win32" }).file, join(dir, "real.exe"));
  assert.equal(resolveCommand("odd", { env, platform: "win32" }).unsupported, true);
  assert.equal(resolveCommand("missing", { env, platform: "win32" }), null);
});

test("non-Windows keeps the bare command name", () => {
  assert.deepEqual(resolveCommand("claude", { platform: "linux" }), { file: "claude", prefix: [], env: {} });
});

test("install: only registry packages, clear error without Node.js", async () => {
  assert.equal(getEngine("claude-code").install.npm, "@anthropic-ai/claude-code");
  assert.equal(getEngine("antigravity").install, undefined);
  await assert.rejects(installEngine(getEngine("antigravity")), /no one-click install/);
  await assert.rejects(installEngine(getEngine("codex"), { resolve: () => null }), /Node\.js is not installed/);
});

test("install: streams npm output and reports success or failure", async () => {
  const fake = (code) => () => ({ file: process.execPath, env: {},
    prefix: ["-e", `console.log("http fetch GET 200 pkg"); console.error("added 1 package"); process.exit(${code})`] });
  const seen = [];
  const ok = await installEngine(getEngine("gemini-cli"), { resolve: fake(0), onProgress: (p) => seen.push(p.message) });
  assert.deepEqual(ok, { ok: true, package: "@google/gemini-cli" });
  assert.equal(seen[0], "npm install -g @google/gemini-cli");
  assert.ok(seen.includes("http fetch GET 200 pkg") && seen.includes("added 1 package"));
  await assert.rejects(installEngine(getEngine("gemini-cli"), { resolve: fake(1) }), /npm exited with code 1/);
});
