import { test } from "node:test";
import assert from "node:assert/strict";
import { loadConfig } from "../src/config.mjs";
import { createAllBotServer } from "../src/server.mjs";
import { loadAuthConfig, publicAuthConfig } from "../src/auth.mjs";

async function withServer(env, fn) {
  const server = createAllBotServer(loadConfig(), { env });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try { await fn(base); } finally { server.closeAllConnections(); server.close(); }
}

test("public config reports the mode and never leaks the token", () => {
  assert.deepEqual(publicAuthConfig(loadAuthConfig({})), { mode: "local" });
  const pub = publicAuthConfig(loadAuthConfig({ ALLBOT_TOKEN: "do_not_leak_me" }));
  assert.equal(pub.mode, "token");
  assert.ok(!JSON.stringify(pub).includes("do_not_leak_me"));
});

test("local mode needs no sign-in", async () => {
  await withServer({}, async (base) => {
    assert.equal((await fetch(`${base}/api/health`)).status, 200);
    const cfg = await (await fetch(`${base}/api/config`)).json();
    assert.equal(cfg.auth.mode, "local");
    assert.equal((await fetch(`${base}/api/bots`)).status, 200);
  });
});

test("token mode requires the shared token", async () => {
  await withServer({ ALLBOT_TOKEN: "legacy-secret" }, async (base) => {
    assert.equal((await fetch(`${base}/api/health`)).status, 200);
    const cfg = await (await fetch(`${base}/api/config`)).text();
    assert.ok(!cfg.includes("legacy-secret"));
    assert.equal((await fetch(`${base}/api/bots`)).status, 401);
    assert.equal((await fetch(`${base}/api/bots`, {
      headers: { "x-allbot-token": "legacy-secret" },
    })).status, 200);
    assert.equal((await fetch(`${base}/api/bots`, {
      headers: { "x-allbot-token": "wrong" },
    })).status, 401);
  });
});
