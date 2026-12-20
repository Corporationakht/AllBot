// Local usage analytics (feature 9). Aggregates the usage records AllBot
// already keeps (newest 1,000 runs). Estimates only: estTokens ≈ chars/4,
// and provider subscription quota is NOT readable by AllBot.

const bucket = () => ({ runs: 0, chars: 0, estTokens: 0 });
const add = (map, key, u) => {
  map[key] ||= bucket();
  map[key].runs++;
  map[key].chars += u.chars || 0;
  map[key].estTokens += u.estTokens || 0;
};
const sorted = (map) => Object.entries(map)
  .map(([key, v]) => ({ key, ...v }))
  .sort((a, b) => b.estTokens - a.estTokens || b.runs - a.runs);

export function aggregateUsage(store, { days = 14, now = new Date() } = {}) {
  const usage = store.data.usage || [];
  const byBot = {}, byEngine = {}, byKind = {}, byDay = {};
  const totals = bucket();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now); d.setDate(d.getDate() - i);
    byDay[d.toISOString().slice(0, 10)] = bucket();
  }
  for (const u of usage) {
    add(byBot, u.botId || "unknown", u);
    add(byEngine, u.engine || "unknown", u);
    add(byKind, u.kind || "chat", u);
    totals.runs++; totals.chars += u.chars || 0; totals.estTokens += u.estTokens || 0;
    const day = String(u.at || "").slice(0, 10);
    if (byDay[day]) add(byDay, day, u);
  }
  const schedules = store.data.schedules || [];
  const approvals = store.data.approvals || [];
  return {
    totals,
    byBot: sorted(byBot),
    byEngine: sorted(byEngine),
    byKind: sorted(byKind),
    byDay: Object.entries(byDay).map(([day, v]) => ({ day, ...v })),
    tasks: {
      schedules: schedules.length,
      schedulesEnabled: schedules.filter((s) => s.enabled).length,
      approvalsPending: approvals.filter((a) => a.status === "pending").length,
      approvalsDecided: approvals.filter((a) => a.status !== "pending").length,
    },
    note: "Local estimate from AllBot runs only (newest 1,000 records). " +
      "estTokens ≈ characters/4. Provider subscription quota cannot be read by AllBot.",
  };
}

const csvCell = (v) => {
  const s = String(v ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function analyticsCsv(store) {
  const rows = [["at", "botId", "engine", "kind", "chars", "estTokens"]];
  for (const u of store.data.usage || []) {
    rows.push([u.at || "", u.botId || "", u.engine || "", u.kind || "chat",
      u.chars || 0, u.estTokens || 0]);
  }
  return rows.map((r) => r.map(csvCell).join(",")).join("\n") + "\n";
}
