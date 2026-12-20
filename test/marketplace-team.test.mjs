import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { generateKeyPairSync, sign } from "node:crypto";
import vm from "node:vm";
import { validateConfig, botFromInput } from "../src/config.mjs";
import { createAllBotServer } from "../src/server.mjs";
import { MARKETPLACE_CATALOG, searchMarketplace } from "../src/marketplace.mjs";
import { roleForUser, createInvite, acceptInvite, hashToken } from "../src/team.mjs";
import { createStore } from "../src/store.mjs";

/* ---------- catalog + team units ---------- */

test("marketplace catalog: curated GitHub skills + builtin connectors, search/filter", () => {
  const skills = MARKETPLACE_CATALOG.filter((e) => e.type === "skill");
  const connectors = MARKETPLACE_CATALOG.filter((e) => e.type === "connector");
  assert.ok(skills.length >= 10 && connectors.length >= 7);
  for (const s of skills) {
    assert.match(s.repo, /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/, s.id);
    assert.equal(s.curated, true);
    assert.equal(s.homepage, `https://github.com/${s.repo}`);
  }
  assert.ok(connectors.every((c) => c.builtin && c.connectorId && c.instructions));
  assert.ok(searchMarketplace({ q: "pdf" }).some((e) => e.id === "skill-anthropic-pdf"));
  assert.ok(searchMarketplace({ type: "connector" }).every((e) => e.type === "connector"));
  assert.equal(searchMarketplace({ q: "zzz-no-match" }).length, 0);
  assert.equal(new Set(MARKETPLACE_CATALOG.map((e) => e.id)).size, MARKETPLACE_CATALOG.length);
});

test("team units: invite token stored hashed only, accept binds email+role", () => {
  const dir = mkdtempSync(join(tmpdir(), "allbot-team-unit-"));
  const store = createStore({ dataDir: dir });
  const { invite, token } = createInvite(store, { email: "Viewer@Example.com", role: "viewer" });
  assert.equal(invite.email, "viewer@example.com");
  assert.ok(!JSON.stringify(store.data).includes(token), "raw token must not be stored");
  assert.equal(store.data.team.invites[0].tokenHash, hashToken(token));
  assert.throws(() => acceptInvite(store, { token, email: "other@example.com" }), /issued for/);
  assert.throws(() => acceptInvite(store, { token: "wrong", email: "viewer@example.com" }), /not recognized/);
  const { member, role } = acceptInvite(store, { token, email: "viewer@example.com", userId: "u1" });
  assert.equal(role, "viewer");
  assert.equal(member.email, "viewer@example.com");
  assert.throws(() => acceptInvite(store, { token, email: "viewer@example.com" }), /accepted/);
  assert.throws(() => createInvite(store, { email: "bad", role: "member" }), /valid invite email/);
  assert.throws(() => createInvite(store, { email: "x@example.com", role: "superuser" }), /Role must be/);
});

test("roleForUser: local=owner, member role, allowlist head=owner, stranger=none", () => {
  const dir = mkdtempSync(join(tmpdir(), "allbot-role-"));
  const store = createStore({ dataDir: dir });
  assert.equal(roleForUser(store, { userId: "local", email: null }), "owner");
  assert.equal(roleForUser(store, { email: "anyone@example.com" }), "owner"); // bootstrap, no members
  store.data.team.members.push(
    { id: "tm_1", email: "owner@example.com", role: "owner" },
    { id: "tm_2", email: "member@example.com", role: "member" });
  assert.equal(roleForUser(store, { email: "MEMBER@example.com" }), "member");
  assert.equal(roleForUser(store, { email: "stranger@example.com" }), "none");
  assert.equal(roleForUser(store, { email: "boss@example.com" },
    { allowedEmails: ["boss@example.com", "member@example.com"] }), "owner");
  assert.equal(roleForUser(store, { email: "second@example.com" },
    { allowedEmails: ["boss@example.com", "second@example.com"] }), "none");
});

test("bot visibility: botFromInput + validateConfig normalize/validate", () => {
  const base = { name: "Helper", engine: "mock" };
  assert.equal(botFromInput(base).visibility, "shared");
  assert.equal(botFromInput({ ...base, visibility: "private" }).visibility, "private");
  assert.equal(botFromInput(base, { id: "helper", visibility: "private" }).visibility, "private");
  assert.throws(() => botFromInput({ ...base, visibility: "public" }), /visibility/);
  const cfg = validateConfig({ bots: [
    { id: "chief", name: "Chief", engine: "mock" },
    { id: "secret", name: "Secret", engine: "mock", visibility: "private" },
    { id: "odd", name: "Odd", engine: "mock", visibility: "whatever" },
  ] });
  assert.deepEqual(cfg.bots.map((b) => b.visibility), ["shared", "private", "shared"]);
});

test("i18n dictionaries: en/id parity, es/ja cover main labels", () => {
  const code = readFileSync(new URL("../public/i18n.js", import.meta.url), "utf8");
  const sandbox = { window: {}, console };
  vm.runInNewContext(code, sandbox);
  const i18n = sandbox.window.AllBotI18n;
  assert.deepEqual([...i18n.languages], ["en", "id", "es", "ja"]);
  const enKeys = Object.keys(i18n.dictionaries.en).sort();
  assert.deepEqual([...Object.keys(i18n.dictionaries.id)].sort(), [...enKeys], "id must cover every en key");
  for (const lang of ["es", "ja"]) {
    const keys = Object.keys(i18n.dictionaries[lang]);
    assert.ok(keys.length >= enKeys.length - 10, `${lang} covers main labels`);
    for (const k of ["tagline", "customBot", "marketplace", "team", "language", "close"]) {
      assert.ok(i18n.dictionaries[lang][k], `${lang}.${k}`);
    }
  }
  assert.equal(i18n.setLanguage("id"), "id");
  assert.equal(i18n.t("customBot"), i18n.dictionaries.id.customBot);
  assert.equal(i18n.setLanguage("xx"), "id"); // unknown language ignored
  const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
  assert.match(html, /id="languageSelect"/);
  assert.match(html, /id="marketplaceBtn"/);
  assert.match(html, /id="teamBtn"/);
  assert.ok((html.match(/data-i18n/g) || []).length >= 40);
  for (const m of html.matchAll(/data-i18n(?:-placeholder|-title)?="([a-zA-Z]+)"/g)) {
    assert.ok(i18n.dictionaries.en[m[1]], `index.html key ${m[1]} exists in en`);
    assert.ok(i18n.dictionaries.id[m[1]], `index.html key ${m[1]} exists in id`);
  }
});

/* ---------- server integration (Clerk users by email) ---------- */

const HOST = "allbot-team.clerk.accounts.dev";
const ISSUER = `https://${HOST}`;
const publishableKey = "pk_test_" + Buffer.from(`${HOST}$`).toString("base64");
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "team-key-1", alg: "RS256", use: "sig" };
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
function tokenFor(email) {
  const now = Math.floor(Date.now() / 1000);
  const header = b64({ alg: "RS256", kid: "team-key-1", typ: "JWT" });
  const payload = b64({ iss: ISSUER, sub: `user_${email}`, sid: "sess_1",
    iat: now, nbf: now - 5, exp: now + 600, email, email_verified: true });
  return `${header}.${payload}.${sign("RSA-SHA256", Buffer.from(`${header}.${payload}`), privateKey).toString("base64url")}`;
}

function tarEntry(name, content) {
  const data = Buffer.from(content);
  const head = Buffer.alloc(512);
  head.write(name, 0, 100);
  head.write((0o644).toString(8).padStart(7, "0") + "\0", 100);
  head.write(data.length.toString(8).padStart(11, "0") + "\0", 124);
  head.write("ustar\0", 257);
  let sum = 0; for (const b of head) sum += b;
  head.write(sum.toString(8).padStart(6, "0") + "\0 ", 148);
  return Buffer.concat([head, data, Buffer.alloc(Math.ceil(data.length / 512) * 512 - data.length)]);
}
const archive = gzipSync(Buffer.concat([
  tarEntry("skills-main/skills/pdf/SKILL.md", "---\nname: PDF\ndescription: PDF skill\n---\n# PDF\nDo PDF things.\n"),
  Buffer.alloc(1024),
]));

async function withTeamServer(fn) {
  const dir = mkdtempSync(join(tmpdir(), "allbot-mkt-team-"));
  const config = validateConfig({ bots: [
    { id: "chief", name: "Chief", engine: "mock", role: "Chief." },
    { id: "helper", name: "Helper", engine: "mock", role: "Helper." },
    { id: "secret", name: "Secret", engine: "mock", role: "Secret.", visibility: "private" },
  ] });
  const env = { CLERK_PUBLISHABLE_KEY: publishableKey,
    ALLBOT_ALLOWED_EMAILS: "owner@example.com,member@example.com,viewer@example.com,stranger@example.com" };
  const fetchFn = async () => ({ ok: true, json: async () => ({ keys: [jwk] }) });
  const fetchImpl = async (url) => {
    const u = String(url);
    const json = (body) => ({ ok: true, status: 200, json: async () => body,
      text: async () => JSON.stringify(body) });
    if (u.endsWith("/repos/anthropics/skills")) return json({ default_branch: "main" });
    if (u.includes("/commits/")) return json({ sha: "abc123" });
    if (u.includes("codeload.github.com")) return { ok: true, status: 200,
      arrayBuffer: async () => archive.buffer.slice(archive.byteOffset, archive.byteOffset + archive.byteLength) };
    return { ok: false, status: 404, json: async () => ({}), text: async () => "nope" };
  };
  const server = createAllBotServer(config, { env, fetchFn, fetchImpl,
    configPath: join(dir, "config.json"), dataDir: dir,
    skillsInstalledDir: join(dir, "skills-installed") });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (email, path, method = "GET", body) => {
    const res = await fetch(base + path, { method,
      headers: { "content-type": "application/json", authorization: `Bearer ${tokenFor(email)}` },
      body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await res.text();
    let data; try { data = JSON.parse(text); } catch { data = text; }
    return { status: res.status, data, text };
  };
  try { await fn({ call, dir }); } finally { server.closeAllConnections(); server.close(); }
}

test("marketplace API: search, connector enable, skill install one click", async () => {
  await withTeamServer(async ({ call }) => {
    const owner = "owner@example.com";
    let r = await call(owner, "/api/marketplace?q=pdf&type=skill");
    assert.equal(r.status, 200);
    assert.ok(r.data.items.some((e) => e.id === "skill-anthropic-pdf" && e.installed === false));
    r = await call(owner, "/api/marketplace?type=connector");
    assert.ok(r.data.items.length >= 7 && r.data.items.every((e) => e.type === "connector"));

    r = await call(owner, "/api/marketplace/connector-github/install", "POST", {});
    assert.equal(r.status, 200);
    assert.equal(r.data.enabled, true);
    assert.equal(r.data.connected, false); // no credentials invented
    assert.match(r.data.instructions, /Connectors/);
    r = await call(owner, "/api/marketplace?q=github&type=connector");
    assert.equal(r.data.items[0].enabled, true);

    r = await call(owner, "/api/marketplace/skill-anthropic-pdf/install", "POST", {});
    assert.equal(r.status, 200, r.text);
    assert.equal(r.data.ok, true);
    assert.equal(r.data.installed[0].name, "PDF");
    r = await call(owner, "/api/marketplace?q=pdf&type=skill");
    assert.equal(r.data.items.find((e) => e.id === "skill-anthropic-pdf").installed, true);
    r = await call(owner, "/api/skills");
    assert.ok(r.data.some((s) => s.installed && s.source === "anthropics/skills"));

    r = await call(owner, "/api/marketplace/nope/install", "POST", {});
    assert.equal(r.status, 404);
  });
});

test("team API: invite/accept, visibility filter, viewer read-only, member chat", async () => {
  await withTeamServer(async ({ call, dir }) => {
    const owner = "owner@example.com", member = "member@example.com",
      viewer = "viewer@example.com", stranger = "stranger@example.com";

    // Stranger (authenticated, not on team) is blocked except team/accept.
    let r = await call(stranger, "/api/bots");
    assert.equal(r.status, 403); assert.equal(r.data.role, "none");
    r = await call(stranger, "/api/team");
    assert.equal(r.status, 200); assert.equal(r.data.role, "none");

    // Owner invites member + viewer; token shown once, hash only on disk.
    const invM = await call(owner, "/api/team/invites", "POST", { email: member, role: "member" });
    assert.equal(invM.status, 201, invM.text);
    assert.ok(invM.data.token && invM.data.acceptPath.includes(invM.data.token));
    const invV = await call(owner, "/api/team/invites", "POST", { email: viewer, role: "viewer" });
    assert.equal(invV.status, 201);
    const onDisk = readFileSync(join(dir, "allbot-store.json"), "utf8");
    assert.ok(!onDisk.includes(invM.data.token) && !onDisk.includes(invV.data.token));
    r = await call(owner, "/api/team");
    assert.equal(r.data.role, "owner");
    assert.ok(r.data.members.some((m) => m.email === owner && m.role === "owner"));
    assert.equal(r.data.invites.length, 2);
    assert.ok(!JSON.stringify(r.data).includes("tokenHash"));

    // Wrong email cannot accept someone else's invite.
    r = await call(viewer, "/api/team/accept", "POST", { token: invM.data.token });
    assert.equal(r.status, 400);
    r = await call(member, "/api/team/accept", "POST", { token: invM.data.token });
    assert.equal(r.status, 200); assert.equal(r.data.role, "member");
    r = await call(viewer, "/api/team/accept", "POST", { token: invV.data.token });
    assert.equal(r.status, 200); assert.equal(r.data.role, "viewer");

    // Private bot hidden from member/viewer, visible to owner.
    for (const who of [member, viewer]) {
      r = await call(who, "/api/bots");
      assert.deepEqual(r.data.map((b) => b.id).sort(), ["chief", "helper"]);
      r = await call(who, "/api/bots/secret/messages");
      assert.equal(r.status, 404);
    }
    r = await call(owner, "/api/bots");
    assert.equal(r.data.length, 3);

    // Viewer read-only: chat + config blocked, reads fine.
    r = await call(viewer, "/api/bots/chief/chat", "POST", { message: "hi" });
    assert.equal(r.status, 403);
    r = await call(viewer, "/api/bots", "POST", { name: "Nope", engine: "mock" });
    assert.equal(r.status, 403);
    r = await call(viewer, "/api/bots/helper", "PATCH", { name: "Helper", engine: "mock" });
    assert.equal(r.status, 403);
    r = await call(viewer, "/api/marketplace/connector-rss/install", "POST", {});
    assert.equal(r.status, 403);

    // Member can chat with a shared bot, cannot manage team or visibility.
    r = await call(member, "/api/bots/helper/chat", "POST", { message: "hello team" });
    assert.equal(r.status, 200); assert.match(r.text, /hello team/);
    r = await call(member, "/api/team/invites", "POST", { email: "x@example.com", role: "member" });
    assert.equal(r.status, 403);
    r = await call(member, "/api/bots/helper", "PATCH",
      { name: "Helper", engine: "mock", visibility: "private" });
    assert.equal(r.status, 403);

    // Owner manages members: promote viewer -> member, then remove.
    r = await call(owner, "/api/team");
    const viewerMember = r.data.members.find((m) => m.email === viewer);
    r = await call(owner, `/api/team/members/${viewerMember.id}`, "PATCH", { role: "member" });
    assert.equal(r.status, 200); assert.equal(r.data.member.role, "member");
    r = await call(viewer, "/api/bots/helper/chat", "POST", { message: "now I can chat" });
    assert.equal(r.status, 200);
    r = await call(owner, `/api/team/members/${viewerMember.id}`, "DELETE");
    assert.equal(r.status, 200);
    r = await call(viewer, "/api/bots");
    assert.equal(r.status, 403); // back to none

    // Last owner cannot be demoted/removed; visibility toggle works.
    r = await call(owner, "/api/team");
    const ownerMember = r.data.members.find((m) => m.email === owner);
    r = await call(owner, `/api/team/members/${ownerMember.id}`, "PATCH", { role: "member" });
    assert.equal(r.status, 400); assert.match(r.data.error, /last owner/);
    r = await call(owner, "/api/bots/helper", "PATCH",
      { name: "Helper", engine: "mock", visibility: "private" });
    assert.equal(r.status, 200); assert.equal(r.data.visibility, "private");
    r = await call(member, "/api/bots");
    assert.deepEqual(r.data.map((b) => b.id), ["chief"]);
  });
});

test("local mode stays owner: marketplace + team usable without Clerk", async () => {
  const dir = mkdtempSync(join(tmpdir(), "allbot-local-team-"));
  const config = validateConfig({ bots: [{ id: "chief", name: "Chief", engine: "mock", role: "Chief." }] });
  const server = createAllBotServer(config, { env: {},
    configPath: join(dir, "config.json"), dataDir: dir });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const team = await (await fetch(`${base}/api/team`)).json();
    assert.equal(team.role, "owner");
    const mkt = await (await fetch(`${base}/api/marketplace?type=skill`)).json();
    assert.ok(mkt.items.length >= 10);
    const inv = await fetch(`${base}/api/team/invites`, { method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "friend@example.com", role: "admin" }) });
    assert.equal(inv.status, 201);
  } finally { server.closeAllConnections(); server.close(); }
});
