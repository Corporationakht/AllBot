import { test } from "node:test";
import assert from "node:assert/strict";
import { ENGINES, validateEngines, getEngine } from "../src/engines.mjs";
import { loadConfig, validateConfig } from "../src/config.mjs";
import { createAllBotServer } from "../src/server.mjs";
import { buildPrompt } from "../src/runner.mjs";
import { planDelegation, runChiefTurn, MAX_SUBTASKS } from "../src/delegate.mjs";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("engine registry is valid and covers subscription CLIs", () => {
  assert.equal(validateEngines(), true);
  for (const id of ["claude-code", "codex", "muse", "antigravity", "copilot", "grok-build",
    "cursor", "opencode", "kimi-code", "amp", "kiro", "cline"]) {
    assert.equal(getEngine(id)?.status, "subscription", id);
  }
  assert.ok(ENGINES.length >= 18);
});

test("example config starts with only Chief and Research", () => {
  const cfg = loadConfig();
  assert.deepEqual(cfg.bots.map((b) => b.id), ["chief", "research"]);
  assert.deepEqual(cfg.bots.map((b) => b.name), ["Chief", "Research"]);
});

test("config rejects unknown engines and bad ids", () => {
  assert.throws(() => validateConfig({ bots: [{ id: "x", name: "X", engine: "nope" }] }));
  assert.throws(() => validateConfig({ bots: [{ id: "Bad Id", name: "X", engine: "mock" }] }));
});

test("prompt includes role and recent history", () => {
  const p = buildPrompt({ name: "Chief", role: "Lead." }, [{ from: "user", text: "halo" }], "lanjut");
  assert.match(p, /Lead\./); assert.match(p, /halo/); assert.match(p, /lanjut/);
});

const mockTeam = () => validateConfig({ bots: [
  { id: "chief", name: "Chief", emoji: "🧭", engine: "mock", role: "Chief of staff." },
  { id: "research", name: "Research", emoji: "🔎", engine: "mock", role: "Research facts with sources." },
]});

test("chief delegates research tasks, capped, never to itself", () => {
  const cfg = mockTeam();
  const plan = planDelegation(cfg.bots[0], cfg.bots, "Research the latest news and verify the facts");
  assert.deepEqual(plan.map((p) => p.bot.id), ["research"]);
  assert.equal(planDelegation(cfg.bots[0], cfg.bots, "hello there").length, 0);
  assert.ok(MAX_SUBTASKS >= 1 && MAX_SUBTASKS <= 5);
});

test("server: chief chat delegates to research (mock) and combines", async () => {
  const dir = mkdtempSync(join(tmpdir(), "allbot-test-"));
  const server = createAllBotServer(mockTeam(), { configPath: join(dir, "config.json") });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    assert.equal((await (await fetch(`${base}/api/health`)).json()).ok, true);
    const bots = await (await fetch(`${base}/api/bots`)).json();
    assert.deepEqual(bots.map((b) => b.id), ["chief", "research"]);
    const res = await fetch(`${base}/api/bots/chief/chat`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ message: "Research the latest facts about AllBot" }),
    });
    const events = (await res.text()).trim().split("\n").map((l) => JSON.parse(l));
    const delegation = events.filter((e) => e.type === "delegation");
    assert.deepEqual(delegation.map((e) => e.status), ["started", "done"]);
    assert.equal(delegation[0].botId, "research");
    assert.equal(events.at(-1).type, "done");
    const page = await (await fetch(`${base}/`)).text();
    assert.match(page, /Custom bot/);
  } finally { server.close(); }
});

test("custom bot creation and engine swap persist to config", async () => {
  const dir = mkdtempSync(join(tmpdir(), "allbot-test-"));
  const configPath = join(dir, "config.json");
  const server = createAllBotServer(mockTeam(), { configPath });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (path, method, body) => fetch(`${base}${path}`, {
    method, headers: { "content-type": "application/json" }, body: JSON.stringify(body),
  });
  try {
    const created = await post("/api/bots", "POST",
      { name: "Writer", emoji: "✍️", role: "Writes articles.", engine: "mock", model: "m1", workspace: "data/workspaces/writer" });
    assert.equal(created.status, 201);
    assert.equal((await created.json()).id, "writer");
    const swapped = await post("/api/bots/writer", "PATCH", { engine: "ollama", model: "" });
    assert.equal(swapped.status, 200);
    const saved = JSON.parse(readFileSync(configPath, "utf8"));
    assert.deepEqual(saved.bots.map((b) => b.id), ["chief", "research", "writer"]);
    assert.equal(saved.bots[2].engine, "ollama");
    assert.equal(saved.bots[2].model, undefined);
    const dup = await post("/api/bots", "POST", { name: "Writer", engine: "mock" });
    assert.equal(dup.status, 409);
  } finally { server.close(); }
});

test("owner logo + bot icons are wired into config, templates, and UI", async () => {
  const { botIcon } = await import("../src/config.mjs");
  const { TEMPLATES } = await import("../src/store.mjs");
  const { existsSync } = await import("node:fs");
  const cfg = loadConfig();
  assert.deepEqual(cfg.bots.map((b) => b.icon), ["bots/chief.png", "bots/research.png"]);
  assert.equal(botIcon({ name: "Apa Saja" }), "bots/custom.png");
  assert.equal(botIcon({ id: "writer" }), "bots/penulis.png");
  for (const t of TEMPLATES) assert.match(t.icon, /^bots\/(konten|server|research|coding|penulis|data)\.png$/);
  for (const f of ["brand/allbot-logo.png", "brand/bot-icons-sheet.png",
    "public/icons/icon-16.png", "public/icons/icon-512.png",
    "public/icons/icon-maskable-512.png", "public/apple-touch-icon.png",
    "public/favicon.ico", "public/bots/chief.png", "public/bots/research.png",
    "public/bots/custom.png",
    "android/app/src/main/res/drawable-nodpi/ic_launcher_foreground.png",
    "android/app/src/main/res/drawable-nodpi/bot_chief.png"]) {
    assert.ok(existsSync(new URL(`../${f}`, import.meta.url)), f);
  }
  const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
  assert.match(html, /icons\/icon-192\.png/);
  assert.match(html, /bots\/chief\.png/);
  assert.doesNotMatch(html, /icon\.svg/);
});
