import { test } from "node:test";
import assert from "node:assert/strict";
import { ENGINES, validateEngines, getEngine } from "../src/engines.mjs";
import { loadConfig, validateConfig } from "../src/config.mjs";
import { createAllBotServer } from "../src/server.mjs";
import { buildPrompt } from "../src/runner.mjs";

test("engine registry is valid and covers subscription CLIs", () => {
  assert.equal(validateEngines(), true);
  for (const id of ["claude-code", "codex", "muse", "antigravity", "copilot", "grok-build",
    "cursor", "opencode", "kimi-code", "amp", "kiro", "cline"]) {
    assert.equal(getEngine(id)?.status, "subscription", id);
  }
  assert.ok(ENGINES.length >= 18);
});

test("example config loads with specialist bots", () => {
  const cfg = loadConfig();
  assert.deepEqual(cfg.bots.map((b) => b.id),
    ["ketua", "konten", "server", "riset", "coding", "demo"]);
});

test("config rejects unknown engines and bad ids", () => {
  assert.throws(() => validateConfig({ bots: [{ id: "x", name: "X", engine: "nope" }] }));
  assert.throws(() => validateConfig({ bots: [{ id: "Bad Id", name: "X", engine: "mock" }] }));
});

test("prompt includes role and recent history", () => {
  const p = buildPrompt({ name: "Ketua", role: "Lead." }, [{ from: "user", text: "halo" }], "lanjut");
  assert.match(p, /Lead\./); assert.match(p, /halo/); assert.match(p, /lanjut/);
});

test("server health, bots, and mock chat streaming", async () => {
  const server = createAllBotServer(loadConfig());
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    assert.equal((await (await fetch(`${base}/api/health`)).json()).ok, true);
    const bots = await (await fetch(`${base}/api/bots`)).json();
    assert.equal(bots.length, 6);
    const res = await fetch(`${base}/api/bots/demo/chat`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ message: "ping" }),
    });
    const events = (await res.text()).trim().split("\n").map((l) => JSON.parse(l));
    assert.equal(events.at(-1).type, "done");
    assert.match(events.at(-1).text, /ping/);
    const page = await (await fetch(`${base}/`)).text();
    assert.match(page, /AllBot/);
  } finally {
    server.close();
  }
});
