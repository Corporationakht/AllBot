import { test } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { loadConfig } from "../src/config.mjs";
import { createAllBotServer } from "../src/server.mjs";
import { loadAuthConfig, publicAuthConfig, frontendApiFromPublishableKey } from "../src/auth.mjs";

const HOST = "allbot-test.clerk.accounts.dev";
const ISSUER = `https://${HOST}`;
const publishableKey = "pk_test_" + Buffer.from(`${HOST}$`).toString("base64");

const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "test-key-1", alg: "RS256", use: "sig" };
const fetchFn = async (url) => {
  assert.equal(url, `${ISSUER}/.well-known/jwks.json`);
  return { ok: true, json: async () => ({ keys: [jwk] }) };
};

const b64 = (obj) => Buffer.from(JSON.stringify(obj)).toString("base64url");
function makeToken(claims = {}, { key = privateKey, kid = "test-key-1", alg = "RS256" } = {}) {
  const now = Math.floor(Date.now() / 1000);
  const header = b64({ alg, kid, typ: "JWT" });
  const payload = b64({
    iss: ISSUER, sub: "user_123", sid: "sess_123",
    iat: now, nbf: now - 5, exp: now + 600,
    azp: "https://allbot.example.com",
    email: "owner@example.com", email_verified: true,
    ...claims,
  });
  const signature = sign("RSA-SHA256", Buffer.from(`${header}.${payload}`), key)
    .toString("base64url");
  return `${header}.${payload}.${signature}`;
}

async function withServer(env, fn) {
  const server = createAllBotServer(loadConfig(), { env, fetchFn });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try { await fn(base); } finally { server.closeAllConnections(); server.close(); }
}

const clerkEnv = {
  CLERK_PUBLISHABLE_KEY: publishableKey,
  CLERK_SECRET_KEY: "sk_test_do_not_leak_me",
  ALLBOT_ALLOWED_EMAILS: "owner@example.com",
  ALLBOT_AUTHORIZED_PARTIES: "https://allbot.example.com",
};

test("publishable key derives the Frontend API URL", () => {
  assert.equal(frontendApiFromPublishableKey(publishableKey), ISSUER);
  assert.equal(frontendApiFromPublishableKey(""), null);
  assert.throws(() => loadAuthConfig({ CLERK_FRONTEND_API_URL: ISSUER }),
    /CLERK_PUBLISHABLE_KEY is empty/);
});

test("public config never leaks the secret key", () => {
  const pub = publicAuthConfig(loadAuthConfig(clerkEnv));
  assert.equal(pub.mode, "clerk");
  assert.equal(pub.clerkPublishableKey, publishableKey);
  assert.ok(!JSON.stringify(pub).includes("do_not_leak_me"));
});

test("Clerk mode: health/config open, API requires a valid token", async () => {
  await withServer(clerkEnv, async (base) => {
    assert.equal((await fetch(`${base}/api/health`)).status, 200);
    const cfg = await (await fetch(`${base}/api/config`)).text();
    assert.ok(!cfg.includes("do_not_leak_me"));
    assert.equal(JSON.parse(cfg).auth.mode, "clerk");

    assert.equal((await fetch(`${base}/api/bots`)).status, 401);
    assert.equal((await fetch(`${base}/api/bots`, {
      headers: { authorization: "Bearer not-a-jwt" },
    })).status, 401);

    const ok = await fetch(`${base}/api/bots`, {
      headers: { authorization: `Bearer ${makeToken()}` },
    });
    assert.equal(ok.status, 200);
    assert.equal((await ok.json()).length, 6);
  });
});

test("Clerk mode: forged, expired, wrong-issuer and wrong-azp tokens rejected", async () => {
  const { privateKey: otherKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const now = Math.floor(Date.now() / 1000);
  const bad = [
    makeToken({}, { key: otherKey }),               // signed by another key
    makeToken({ exp: now - 3600 }),                  // expired
    makeToken({ nbf: now + 3600 }),                  // not yet valid
    makeToken({ iss: "https://evil.clerk.accounts.dev" }),
    makeToken({ azp: "https://evil.example.com" }),
    makeToken({}, { alg: "none" }),
    makeToken().slice(0, -4) + "AAAA",               // tampered signature
  ];
  await withServer(clerkEnv, async (base) => {
    for (const token of bad) {
      const res = await fetch(`${base}/api/bots`, {
        headers: { authorization: `Bearer ${token}` },
      });
      assert.equal(res.status, 401, token.slice(0, 24));
    }
  });
});

test("Clerk mode: email allowlist is fail-closed", async () => {
  await withServer(clerkEnv, async (base) => {
    const get = (token) => fetch(`${base}/api/bots`, {
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal((await get(makeToken({ email: "stranger@example.com" }))).status, 403);
    assert.equal((await get(makeToken({ email: undefined }))).status, 403);
    assert.equal((await get(makeToken({ email_verified: false }))).status, 403);
    assert.equal((await get(makeToken({ email: "OWNER@example.com" }))).status, 200);
  });
});

test("local mode without Clerk still works and warns", async () => {
  await withServer({}, async (base) => {
    const cfg = await (await fetch(`${base}/api/config`)).json();
    assert.equal(cfg.auth.mode, "local");
    assert.match(cfg.auth.warning, /Local\/demo mode/);
    assert.equal((await fetch(`${base}/api/bots`)).status, 200);
  });
});

test("legacy token still works alone and alongside Clerk", async () => {
  await withServer({ ALLBOT_TOKEN: "legacy-secret" }, async (base) => {
    assert.equal((await fetch(`${base}/api/bots`)).status, 401);
    assert.equal((await fetch(`${base}/api/bots`, {
      headers: { "x-allbot-token": "legacy-secret" },
    })).status, 200);
    assert.equal((await fetch(`${base}/api/bots`, {
      headers: { "x-allbot-token": "wrong" },
    })).status, 401);
  });
  await withServer({ ...clerkEnv, ALLBOT_TOKEN: "legacy-secret" }, async (base) => {
    assert.equal((await fetch(`${base}/api/bots`, {
      headers: { "x-allbot-token": "legacy-secret" },
    })).status, 200);
  });
});
