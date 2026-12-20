import { mkdirSync, readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./config.mjs";

const safeBotId = (botId) => {
  if (!/^[a-z0-9-]+$/.test(String(botId || ""))) throw new Error("Invalid bot id");
  return botId;
};
const dirOf = (options = {}) =>
  join(options.dataDir || process.env.ALLBOT_DATA_DIR || join(ROOT, "data"), "history");

export function readHistory(botId, options = {}) {
  const file = join(dirOf(options), `${safeBotId(botId)}.json`);
  if (!existsSync(file)) return [];
  try {
    const data = JSON.parse(readFileSync(file, "utf8"));
    return Array.isArray(data) ? data : [];
  } catch { return []; }
}

export function appendHistory(botId, entry, options = {}) {
  const dir = dirOf(options);
  mkdirSync(dir, { recursive: true });
  const history = readHistory(botId, options);
  history.push({ at: new Date().toISOString(), ...entry });
  writeFileSync(join(dir, `${safeBotId(botId)}.json`), JSON.stringify(history.slice(-500), null, 2), { mode: 0o600 });
  return history;
}

export function searchHistory(query, bots, options = {}) {
  const q = String(query || "").toLowerCase().trim();
  if (!q) return [];
  const names = Object.fromEntries(bots.map((b) => [b.id, b.name]));
  const dir = dirOf(options);
  const ids = existsSync(dir)
    ? readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5))
    : bots.map((b) => b.id);
  const out = [];
  for (const botId of ids) {
    for (const h of readHistory(botId, options)) {
      if (String(h.text || "").toLowerCase().includes(q)) {
        out.push({ botId, botName: names[botId] || botId, ...h });
      }
    }
  }
  return out.sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 100);
}

export function writeHistory(botId, history, options = {}) {
  const dir = dirOf(options);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${safeBotId(botId)}.json`),
    JSON.stringify(Array.isArray(history) ? history.slice(-500) : [], null, 2), { mode: 0o600 });
}
