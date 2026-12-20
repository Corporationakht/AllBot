import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { validateConfig } from "../src/config.mjs";
import { createAllBotServer } from "../src/server.mjs";
import { needsApproval, nextRun } from "../src/store.mjs";

const team = () => validateConfig({ bots: [
  { id: "chief", name: "Chief", emoji: "🧭", engine: "mock", role: "Chief of staff." },
  { id: "research", name: "Research", emoji: "🔎", engine: "mock", role: "Research facts." },
]});
async function withServer(fn) {
  const dir = mkdtempSync(join(tmpdir(), "allbot-feat-"));
  const server = createAllBotServer(team(), { configPath: join(dir, "config.json"), dataDir: dir });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (path, method = "GET", body) => {
    const res = await fetch(base + path, { method,
      headers: { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: res.status, text: await res.text() };
  };
  const json = async (...a) => { const r = await call(...a); return { ...r, data: JSON.parse(r.text || "{}") }; };
  try { await fn({ base, call, json }); } finally { server.close(); }
}

test("approval detection and schedule next run", () => {
  assert.equal(needsApproval("please delete that file"), true);
  assert.equal(needsApproval("tolong posting ini"), true);
  assert.equal(needsApproval("explain photosynthesis"), false);
  assert.ok(new Date(nextRun({ kind: "interval", everyMinutes: 5 })) > new Date());
  assert.ok(new Date(nextRun({ kind: "daily", time: "09:00" })) > new Date());
});

test("memory, templates, search, sync, usage", async () => {
  await withServer(async ({ json, call }) => {
    const mem = await json("/api/memory", "POST", { text: "User likes short replies" });
    assert.equal(mem.status, 201);
    assert.equal((await json("/api/memory")).data.length, 1);
    await json(`/api/memory/${mem.data.id}`, "PATCH", { text: "User likes very short replies" });
    const tpl = await json("/api/templates");
    assert.ok(tpl.data.length >= 4);
    const created = await json("/api/templates/coding/create", "POST", {});
    assert.equal(created.status, 201);
    await call("/api/bots/chief/chat", "POST", { message: "hello zebra" });
    const found = await json("/api/search?q=zebra");
    assert.ok(found.data.length >= 1);
    await json("/api/sync/heartbeat", "POST", { device: "Laptop" });
    const sync = await json("/api/sync");
    assert.equal(sync.data.devices[0].name, "Laptop");
    const usage = await json("/api/usage");
    assert.ok(usage.data.byEngine.mock.runs >= 1);
    const settings = await json("/api/usage/settings", "PATCH",
      { autoPickEngine: true, quotas: { mock: 1 } });
    assert.equal(settings.data.autoPickEngine, true);
    await json(`/api/memory/${mem.data.id}`, "DELETE");
    assert.equal((await json("/api/memory")).data.length, 0);
  });
});

test("schedules run, notify, and appear in chat", async () => {
  await withServer(async ({ json }) => {
    const s = await json("/api/schedules", "POST",
      { name: "Morning", botId: "chief", prompt: "daily plan", kind: "daily", time: "09:00" });
    assert.equal(s.status, 201);
    assert.ok(s.data.nextRunAt);
    const run = await json(`/api/schedules/${s.data.id}/run`, "POST", {});
    assert.match(run.data.text, /daily plan/);
    const notifs = await json("/api/notifications");
    assert.ok(notifs.data.length >= 1);
    const history = await json("/api/bots/chief/messages");
    assert.ok(history.data.some((h) => h.text.includes("[Scheduled]")));
  });
});

test("files upload, attach, list, download, type guard", async () => {
  await withServer(async ({ json, call }) => {
    const up = await json("/api/bots/chief/files", "POST",
      { name: "note.txt", dataBase64: Buffer.from("secret banana").toString("base64") });
    assert.equal(up.status, 201);
    const bad = await json("/api/bots/chief/files", "POST",
      { name: "evil.exe", dataBase64: Buffer.from("x").toString("base64") });
    assert.equal(bad.status, 400);
    const list = await json("/api/bots/chief/files");
    assert.equal(list.data[0].name, "note.txt");
    const dl = await call("/api/bots/chief/files/note.txt");
    assert.match(dl.text, /secret banana/);
    const chat = await call("/api/bots/chief/chat", "POST",
      { message: "read this", attachments: ["note.txt"] });
    assert.match(chat.text, /done/);
  });
});

test("group chat: chief moderates, bots answer in turn", async () => {
  await withServer(async ({ json, call }) => {
    const g = await json("/api/groups", "POST",
      { name: "Team", botIds: ["chief", "research"] });
    assert.equal(g.status, 201);
    const chat = await call(`/api/groups/${g.data.id}/chat`, "POST", { message: "plan today" });
    const events = chat.text.trim().split("\n").map((l) => JSON.parse(l));
    assert.equal(events[0].type, "moderator");
    assert.deepEqual(events.filter((e) => e.status === "done").map((e) => e.botId),
      ["chief", "research"]);
  });
});

test("sensitive actions pause for approval, then run when approved", async () => {
  await withServer(async ({ json, call }) => {
    const first = await call("/api/bots/chief/chat", "POST", { message: "delete the old file" });
    const evt = JSON.parse(first.text.trim().split("\n")[0]);
    assert.equal(evt.type, "approval-required");
    const decided = await json(`/api/approvals/${evt.approval.id}/decide`, "POST",
      { decision: "approved" });
    assert.equal(decided.data.status, "approved");
    const second = await call("/api/bots/chief/chat", "POST",
      { message: "delete the old file", approvalId: evt.approval.id });
    assert.match(second.text, /"type":"done"/);
  });
});
