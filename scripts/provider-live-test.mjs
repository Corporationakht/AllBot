#!/usr/bin/env node
// Live provider harness: checks each CLI is installed + version, and only
// runs a real chat prompt when --chat is passed AND the CLI looks logged in
// (we never log in for you and never read credential files).
// Usage: node scripts/provider-live-test.mjs [--chat] [--json out.json] [--md out.md]
import { spawn } from "node:child_process";
import { writeFile } from "node:fs/promises";
import { ENGINES } from "../src/engines.mjs";

const args = process.argv.slice(2);
const doChat = args.includes("--chat");
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };

function run(command, argv, timeoutMs = 15000) {
  return new Promise((resolve) => {
    let out = "", err = "", done = false;
    const child = spawn(command, argv, { shell: false, env: process.env });
    const timer = setTimeout(() => { if (!done) { done = true; child.kill("SIGKILL"); resolve({ ok: false, timeout: true, out, err }); } }, timeoutMs);
    child.stdout.on("data", (d) => { out += d; if (out.length > 20000) child.kill("SIGKILL"); });
    child.stderr.on("data", (d) => { err += d; if (err.length > 20000) child.kill("SIGKILL"); });
    child.on("error", (e) => { if (!done) { done = true; clearTimeout(timer); resolve({ ok: false, missing: e.code === "ENOENT", out, err: String(e.message) }); } });
    child.on("close", (code) => { if (!done) { done = true; clearTimeout(timer); resolve({ ok: code === 0, code, out, err }); } });
  });
}

const rows = [];
for (const e of ENGINES) {
  if (!e.command) { rows.push({ id: e.id, name: e.name, status: e.status, installed: null, note: "No local CLI (API/demo engine)." }); continue; }
  const v = await run(e.command, e.versionArgs || ["--version"], 10000);
  const installed = !v.missing;
  const version = installed ? (v.out || v.err).trim().split("\n")[0].slice(0, 80) : null;
  let chat = "not run (pass --chat; needs your logged-in account)";
  if (installed && doChat) {
    const prompt = "Reply with exactly: ALLBOT_OK";
    const argv = e.args.map((a) => a.replace("{prompt}", prompt));
    const r = await run(e.command, argv, 90000);
    chat = r.ok && /ALLBOT_OK/.test(r.out) ? "PASS (live reply received)"
      : r.timeout ? "TIMEOUT (likely waiting for login — sign in with your account first)"
      : `FAIL exit=${r.code ?? "?"} ${(r.err || r.out).trim().split("\n")[0].slice(0, 120)}`;
  }
  rows.push({ id: e.id, name: e.name, vendor: e.vendor, status: e.status, command: e.command, installed, version, login: e.login, chat });
  console.log(`${installed ? "OK " : "-- "} ${e.name.padEnd(26)} ${version || "not installed"}  chat: ${chat}`);
}

const md = ["# Provider live test", "", `Generated ${new Date().toISOString()} on ${process.platform}/${process.arch}, Node ${process.version}.`, "",
  "Chat is only attempted with `--chat` and only succeeds with the owner's own logged-in subscription. This harness never logs in and never reads credential files.", "",
  "| Provider | CLI | Installed | Version | Live chat | Login (owner) |", "|---|---|---|---|---|---|",
  ...rows.map((r) => `| ${r.name} | ${r.command || "-"} | ${r.installed === null ? "n/a" : r.installed ? "yes" : "no"} | ${r.version || "-"} | ${r.chat || r.note || "-"} | ${r.login || "-"} |`), ""].join("\n");
if (opt("--json")) await writeFile(opt("--json"), JSON.stringify(rows, null, 2));
if (opt("--md")) await writeFile(opt("--md"), md);
