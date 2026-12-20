import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { randomUUID } from "node:crypto";
import { ROOT } from "./config.mjs";

export const id = (p) => `${p}_${randomUUID().slice(0, 8)}`;
export const now = () => new Date().toISOString();

export function createStore(options = {}) {
  const dir = options.dataDir || process.env.ALLBOT_DATA_DIR || join(ROOT, "data");
  const file = join(dir, "allbot-store.json");
  let data = { memory: [], schedules: [], notifications: [], groups: [],
    approvals: [], usage: [], devices: [], connectors: {}, audit: [], pushSubs: [],
    onboarding: { done: false, step: 0 }, fallbackLog: [],
    team: { members: [], invites: [] },
    marketplace: { enabledConnectors: [] },
    apiTokens: [], webhooks: [], e2ee: null,
    mcp: { servers: [], managed: {}, lastSync: null }, providers: [],
    settings: { autoPickEngine: false, quotas: {} } };
  if (existsSync(file)) {
    try { data = { ...data, ...JSON.parse(readFileSync(file, "utf8")) }; } catch {}
  }
  // Normalize nested shapes so older store files gain new fields.
  data.team = { members: [], invites: [], ...(data.team || {}) };
  data.team.members ||= []; data.team.invites ||= [];
  data.marketplace = { enabledConnectors: [], ...(data.marketplace || {}) };
  data.marketplace.enabledConnectors ||= [];
  data.connectors ||= {}; data.settings ||= { autoPickEngine: false, quotas: {} };
  data.apiTokens ||= []; data.webhooks ||= []; data.e2ee ??= null;
  data.mcp = { servers: [], managed: {}, lastSync: null, ...(data.mcp || {}) };
  data.mcp.servers ||= []; data.mcp.managed ||= {}; data.providers ||= [];
  const save = () => {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify(data, null, 2), { mode: 0o600 });
  };
  return { data, save, dir, file };
}

export const TEMPLATES = [
  { id: "content", icon: "bots/konten.png", name: "Konten", emoji: "🎬", engine: "claude-code",
    role: "You plan and write social content: scripts, hooks, captions, posting schedules." },
  { id: "server", icon: "bots/server.png", name: "Server", emoji: "🖥️", engine: "codex",
    role: "You maintain servers and deployments: services, disk, logs, safe changes." },
  { id: "research-plus", icon: "bots/research.png", name: "Riset Mendalam", emoji: "🔎", engine: "antigravity",
    role: "You research deeply, verify facts, and always cite sources." },
  { id: "coding", icon: "bots/coding.png", name: "Coding", emoji: "💻", engine: "codex",
    role: "You write, review, and test code. Small safe changes, explain trade-offs." },
  { id: "writer", icon: "bots/penulis.png", name: "Penulis", emoji: "✍️", engine: "claude-code",
    role: "You write and edit articles in the user's voice." },
  { id: "data", icon: "bots/data.png", name: "Data", emoji: "📊", engine: "codex",
    role: "You analyse data, spreadsheets, and numbers, and explain them simply." },
];

const SENSITIVE = [
  /\b(send|kirim|post|posting|publish|terbitkan|email|hapus|delete|remove|rm\s|drop|bayar|pay|transfer|restart|deploy)\b/i,
];
export function needsApproval(message) {
  return SENSITIVE.some((r) => r.test(String(message || "")));
}

export function nextRun(schedule, from = new Date()) {
  const d = new Date(from);
  if (schedule.kind === "interval") {
    return new Date(d.getTime() + Math.max(1, schedule.everyMinutes || 60) * 60000).toISOString();
  }
  const [h, m] = String(schedule.time || "09:00").split(":").map(Number);
  d.setHours(h || 0, m || 0, 0, 0);
  if (schedule.kind === "weekly") {
    const target = schedule.weekday ?? 1;
    while (d.getDay() !== target || d <= from) d.setDate(d.getDate() + 1);
  } else if (d <= from) d.setDate(d.getDate() + 1);
  return d.toISOString();
}

export function usageSummary(store) {
  const byEngine = {}, byBot = {};
  for (const u of store.data.usage) {
    for (const [map, key] of [[byEngine, u.engine], [byBot, u.botId]]) {
      map[key] ||= { runs: 0, chars: 0, estTokens: 0 };
      map[key].runs++; map[key].chars += u.chars || 0; map[key].estTokens += u.estTokens || 0;
    }
  }
  return { byEngine, byBot, quotas: store.data.settings.quotas || {},
    autoPickEngine: !!store.data.settings.autoPickEngine,
    note: "Local estimate from AllBot runs only. Provider subscription quota cannot be read by AllBot." };
}

// Chief auto-pick: if Chief's engine passed its local quota estimate,
// run Chief on the least-used other bot engine instead.
export function pickChiefBot(chief, bots, store) {
  if (!store.data.settings.autoPickEngine) return chief;
  const quota = (store.data.settings.quotas || {})[chief.engine];
  if (!quota) return chief;
  const used = usageSummary(store).byEngine[chief.engine]?.estTokens || 0;
  if (used < quota) return chief;
  const others = bots.filter((b) => b.id !== chief.id);
  if (!others.length) return chief;
  const summary = usageSummary(store).byEngine;
  const best = others.sort((a, b) =>
    (summary[a.engine]?.estTokens || 0) - (summary[b.engine]?.estTokens || 0))[0];
  return { ...chief, engine: best.engine, model: best.model };
}
