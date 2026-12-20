import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./config.mjs";

const DIR = join(ROOT, "data/history");

export function readHistory(botId) {
  const file = join(DIR, `${botId}.json`);
  if (!existsSync(file)) return [];
  try {
    const data = JSON.parse(readFileSync(file, "utf8"));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export function appendHistory(botId, entry) {
  mkdirSync(DIR, { recursive: true });
  const history = readHistory(botId);
  history.push({ at: new Date().toISOString(), ...entry });
  writeFileSync(join(DIR, `${botId}.json`), JSON.stringify(history.slice(-500), null, 2));
  return history;
}
