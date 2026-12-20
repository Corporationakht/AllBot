import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import vm from "node:vm";
import { validateConfig } from "../src/config.mjs";
import { createAllBotServer } from "../src/server.mjs";
import { createApiTokenRecord, verifyApiToken, signWebhook,
  verifyWebhookSignature } from "../src/public-api.mjs";
import { aggregateUsage, analyticsCsv } from "../src/analytics.mjs";
import { validateE2eeBlob } from "../src/e2ee.mjs";
import { validatePlugin } from "../sdk/validate.mjs";
import { runAction } from "../sdk/examples/hello-connector/index.mjs";
import { auditAssets } from "../scripts/audit-assets.mjs";

const team = () => validateConfig({ bots: [
  { id: "chief", name: "Chief", emoji: "🧭", engine: "mock", role: "Chief of staff." },
  { id: "research", name: "Research", emoji: "🔎", engine: "mock", role: "Research facts." },
]});
async function withServer(fn, options = {}) {
  const dir = mkdtempSync(join(tmpdir(), "allbot-extras-"));
  const server = createAllBotServer(team(),
    { configPath: join(dir, "config.json"), dataDir: dir, ...options });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (path, method = "GET", body, headers = {}) => {
    const res = await fetch(base + path, { method,
      headers: { "content-type": "application/json", ...headers },
      body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: res.status, text: await res.text(), headers: res.headers };
  };
  const json = async (...a) => { const r = await call(...a);
    return { ...r, data: JSON.parse(r.text || "{}") }; };
  try { await fn({ base, call, json, dir }); } finally { server.close(); }
}
const loadBrowserLib = (file) => {
  const sandbox = { console, TextEncoder, TextDecoder, btoa, atob, crypto: globalThis.crypto };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(readFileSync(new URL(`../public/${file}`, import.meta.url), "utf8"), sandbox);
  return sandbox;
};

/* 4. live voice helpers */
test("voice: sentence splitting, speakable text, barge-in heuristic", () => {
  const { AllBotExtrasLib: L } = loadBrowserLib("extras-lib.js");
  const [sentences, rest] = L.splitSentences("Halo dunia. Apa kabar? Baik saja");
  assert.deepEqual([...sentences], ["Halo dunia.", "Apa kabar?"]);
  assert.equal(rest, "Baik saja");
  assert.equal(L.speakable("**Penting** lihat `kode` https://x.example/a"),
    "Penting lihat kode link");
  assert.equal(L.isBargeIn("tunggu dulu", "Ini jawaban panjang dari bot"), true);
  assert.equal(L.isBargeIn("jawaban panjang", "Ini jawaban panjang dari bot"), false);
  assert.equal(L.isBargeIn("ok", "apa pun"), false);
  const html = readFileSync(new URL("../public/extras.js", import.meta.url), "utf8");
  assert.match(html, /SpeechRecognition/);
  assert.match(html, /not supported in this browser/); // clear fallback
});

/* 5. screen share audit + chief request marker wiring */
test("screen: audit endpoint validates actions and logs them", async () => {
  await withServer(async ({ json }) => {
    const ok = await json("/api/screen/audit", "POST", { action: "capture", botId: "chief" });
    assert.equal(ok.status, 201);
    const bad = await json("/api/screen/audit", "POST", { action: "spy" });
    assert.equal(bad.status, 400);
    const audit = await json("/api/audit");
    assert.ok(audit.data.some((a) => a.kind === "screen:capture"));
  });
  const extras = readFileSync(new URL("../public/extras.js", import.meta.url), "utf8");
  assert.match(extras, /getDisplayMedia/);
  assert.match(extras, /\[\[ALLBOT_SCREENSHOT\]\]/);
  assert.match(extras, /request-denied/);
});

/* 6. E2EE sync: browser crypto roundtrip + server stores ciphertext only */
test("e2ee: PBKDF2/AES-GCM roundtrip, wrong passphrase fails", async () => {
  const { AllBotCrypto } = loadBrowserLib("crypto-sync.js");
  const secret = { bots: [{ name: "Chief" }], note: "rahasia-xyz" };
  const blob = await AllBotCrypto.encryptJson("passphrase-benar", secret);
  assert.equal(blob.kdf, "PBKDF2-SHA256");
  assert.ok(blob.iterations >= 100000);
  assert.ok(!JSON.stringify(blob).includes("rahasia-xyz"));
  assert.deepEqual(JSON.parse(JSON.stringify(
    await AllBotCrypto.decryptJson("passphrase-benar", blob))), secret);
  await assert.rejects(() => AllBotCrypto.decryptJson("salah-pass", blob), /wrong passphrase/);
  await assert.rejects(() => AllBotCrypto.encryptJson("short", secret), /at least 8/);
});

test("e2ee: server rejects plaintext fields, stores ciphertext only", async () => {
  const { AllBotCrypto } = loadBrowserLib("crypto-sync.js");
  const blob = await AllBotCrypto.encryptJson("passphrase-benar", { hello: "dunia" });
  assert.throws(() => validateE2eeBlob({ ...blob, plaintext: "x" }), /ciphertext only/);
  assert.throws(() => validateE2eeBlob({ ...blob, iterations: 10 }), /iterations/);
  await withServer(async ({ json, dir }) => {
    const put = await json("/api/e2ee/blob", "PUT", blob);
    assert.equal(put.status, 200);
    const got = await json("/api/e2ee/blob");
    assert.equal(got.data.blob.ciphertext, blob.ciphertext);
    const onDisk = readFileSync(join(dir, "allbot-store.json"), "utf8");
    assert.ok(!onDisk.includes("passphrase-benar"));
    assert.ok(!onDisk.includes("dunia"));
    const bad = await json("/api/e2ee/blob", "PUT", { ...blob, note: "plaintext" });
    assert.equal(bad.status, 400);
  });
});

/* 7. public API + webhooks */
test("api tokens: hash-only storage, scope check, HMAC signature", () => {
  const { token, record } = createApiTokenRecord({ name: "ci", scopes: ["chat:write", "bogus"] });
  assert.match(token, /^abt_/);
  assert.deepEqual(record.scopes, ["chat:write"]);
  assert.ok(!JSON.stringify(record).includes(token));
  assert.equal(verifyApiToken([record], `Bearer ${token}`), record);
  assert.equal(verifyApiToken([record], "Bearer abt_wrong"), null);
  assert.throws(() => createApiTokenRecord({ scopes: ["nope"] }), /scopes/);
  const sig = signWebhook("whsec_x", '{"a":1}');
  assert.equal(verifyWebhookSignature("whsec_x", '{"a":1}', sig), true);
  assert.equal(verifyWebhookSignature("whsec_x", '{"a":2}', sig), false);
});

test("public API: bots/chat/tasks with scopes, approval gate, revoke", async () => {
  await withServer(async ({ json }) => {
    const created = await json("/api/api-tokens", "POST",
      { name: "script", scopes: ["bots:read", "chat:write", "tasks:read", "tasks:write"] });
    assert.equal(created.status, 201);
    const auth = { authorization: `Bearer ${created.data.token}` };
    assert.equal((await json("/api/v1/bots")).status, 401);
    const bots = await json("/api/v1/bots", "GET", undefined, auth);
    assert.deepEqual(bots.data.map((b) => b.id), ["chief", "research"]);
    const chat = await json("/api/v1/chat", "POST",
      { botId: "research", message: "hello api" }, auth);
    assert.equal(chat.status, 200);
    assert.match(chat.data.text, /hello api/);
    const sensitive = await json("/api/v1/chat", "POST",
      { botId: "chief", message: "delete everything" }, auth);
    assert.equal(sensitive.status, 202);
    assert.equal(sensitive.data.approvalRequired, true);
    const task = await json("/api/v1/tasks", "POST",
      { name: "Pagi", botId: "chief", prompt: "rencana hari ini", kind: "daily", time: "08:00" }, auth);
    assert.equal(task.status, 201);
    const run = await json(`/api/v1/tasks/${task.data.id}/run`, "POST", {}, auth);
    assert.match(run.data.text, /rencana hari ini/);
    assert.equal((await json("/api/v1/tasks", "GET", undefined, auth)).data.length, 1);
    // Scope-limited token cannot chat.
    const limited = await json("/api/api-tokens", "POST", { name: "ro", scopes: ["bots:read"] });
    const denied = await json("/api/v1/chat", "POST", { message: "hi" },
      { authorization: `Bearer ${limited.data.token}` });
    assert.equal(denied.status, 403);
    // Revoked token stops working; list never leaks hash/token.
    await json(`/api/api-tokens/${created.data.record.id}`, "DELETE");
    assert.equal((await json("/api/v1/bots", "GET", undefined, auth)).status, 401);
    const list = await json("/api/api-tokens");
    assert.ok(!JSON.stringify(list.data).includes(created.data.token));
    assert.ok(list.data.every((t) => !t.hash));
  });
});

test("webhooks: signed delivery on events + test endpoint", async () => {
  const deliveries = [];
  const fetchImpl = async (url, opts) => {
    deliveries.push({ url, headers: opts.headers, body: opts.body });
    return { ok: true, status: 200, text: async () => "{}" };
  };
  await withServer(async ({ json }) => {
    const wh = await json("/api/webhooks", "POST", { url: "https://hooks.example.com/allbot" });
    assert.equal(wh.status, 201);
    assert.match(wh.data.secret, /^whsec_/);
    const testRun = await json(`/api/webhooks/${wh.data.record.id}/test`, "POST", {});
    assert.equal(testRun.data.ok, true);
    const tok = await json("/api/api-tokens", "POST", { name: "x", scopes: ["chat:write"] });
    await json("/api/v1/chat", "POST", { botId: "research", message: "halo webhook" },
      { authorization: `Bearer ${tok.data.token}` });
    await new Promise((r) => setTimeout(r, 50)); // fire-and-forget delivery
    const events = deliveries.map((d) => d.headers["x-allbot-event"]);
    assert.ok(events.includes("webhook.test"));
    assert.ok(events.includes("chat.completed"));
    for (const d of deliveries) {
      assert.equal(verifyWebhookSignature(wh.data.secret, d.body,
        d.headers["x-allbot-signature"]), true);
    }
    const list = await json("/api/webhooks");
    assert.ok(!JSON.stringify(list.data).includes(wh.data.secret));
  }, { fetchImpl });
});

/* 8. plugin SDK */
test("sdk: templates + examples validate, example runs, bad plugin rejected", async () => {
  for (const dir of ["sdk/templates/connector", "sdk/templates/skill",
                     "sdk/examples/hello-connector", "sdk/examples/hello-skill"]) {
    const r = validatePlugin(new URL(`../${dir}`, import.meta.url).pathname);
    assert.equal(r.ok, true, `${dir}: ${r.errors.join("; ")}`);
  }
  assert.equal((await runAction("ping")).pong, true);
  assert.deepEqual(await runAction("echo", { text: "hi" }), { echo: "hi" });
  await assert.rejects(() => runAction("nope"), /unknown action/);
  const dir = mkdtempSync(join(tmpdir(), "allbot-plugin-"));
  const bad = join(dir, "bad-plugin");
  mkdirSync(bad);
  writeFileSync(join(bad, "plugin.json"), JSON.stringify(
    { id: "other-name", type: "connector", name: "X", version: "banana" }));
  const r = validatePlugin(bad);
  assert.equal(r.ok, false);
  assert.ok(r.errors.length >= 3);
});

/* 9. analytics */
test("analytics: aggregation, CSV escaping, endpoints, SVG chart", async () => {
  const store = { data: {
    usage: [
      { at: new Date().toISOString(), botId: "chief", engine: "mock", kind: "chat", chars: 400, estTokens: 100 },
      { at: new Date().toISOString(), botId: "research", engine: "mock", kind: "api", chars: 200, estTokens: 50 },
      { at: "2020-01-01T00:00:00Z", botId: 'we"ird', engine: "x", chars: 4, estTokens: 1 },
    ],
    schedules: [{ enabled: true }, { enabled: false }],
    approvals: [{ status: "pending" }, { status: "approved" }],
  } };
  const a = aggregateUsage(store);
  assert.equal(a.totals.runs, 3);
  assert.equal(a.byBot[0].key, "chief");
  assert.equal(a.byKind.find((k) => k.key === "api").runs, 1);
  assert.equal(a.byDay.length, 14);
  assert.equal(a.tasks.schedulesEnabled, 1);
  const csv = analyticsCsv(store);
  assert.match(csv, /^at,botId,engine,kind,chars,estTokens\n/);
  assert.match(csv, /"we""ird"/);
  const { AllBotExtrasLib: L } = loadBrowserLib("extras-lib.js");
  const svg = L.barChartSvg([{ key: "<b>", value: 10, label: "10 tok" }], { title: "t" });
  assert.match(svg, /<svg/);
  assert.ok(!svg.includes("<b>"));
  await withServer(async ({ json, call }) => {
    await call("/api/bots/research/chat", "POST", { message: "analytics please" });
    const data = await json("/api/analytics");
    assert.ok(data.data.totals.runs >= 1);
    assert.ok(data.data.byBot.some((b) => b.key === "research"));
    const csvRes = await call("/api/analytics.csv");
    assert.match(csvRes.headers.get("content-type"), /text\/csv/);
    assert.match(csvRes.text, /research/);
  });
});

/* 10. accessibility + performance */
test("a11y/perf: skip link, aria, focus, contrast vars, lazy extras, gzip+cache", async () => {
  const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
  assert.match(html, /class="skip-link"/);
  assert.match(html, /role="log"/);
  assert.match(html, /aria-label="Attach file or image"/);
  assert.match(html, /data-lazy/);
  assert.ok(!html.includes('src="extras.js"'), "extras must stay lazy-loaded");
  const css = readFileSync(new URL("../public/style.css", import.meta.url), "utf8");
  assert.match(css, /:focus-visible/);
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /--muted:#565664/);
  const report = auditAssets(new URL("../public", import.meta.url).pathname);
  assert.ok(report.initial.gzipBytes < 60 * 1024, `initial gzip ${report.initial.gzipBytes}`);
  assert.ok(report.lazy.bytes > 0);
  assert.equal(report.files.filter((f) => f.overBudget).length, 0);
  await withServer(async ({ call }) => {
    const js = await call("/app.js", "GET", undefined, { "accept-encoding": "gzip" });
    assert.equal(js.headers.get("content-encoding"), "gzip");
    assert.match(js.headers.get("cache-control"), /max-age=300/);
    const img = await call("/icons/icon-64.png");
    assert.match(img.headers.get("cache-control"), /max-age=86400/);
    const page = await call("/");
    assert.equal(page.headers.get("cache-control"), "no-store");
  });
});
