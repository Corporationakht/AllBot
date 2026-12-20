import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { getEngine } from "./engines.mjs";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

export function loadConfig(path) {
  const candidates = path
    ? [path]
    : [join(ROOT, "config/allbot.config.json"), join(ROOT, "config/allbot.config.example.json")];
  for (const p of candidates) {
    if (existsSync(p)) return validateConfig(JSON.parse(readFileSync(p, "utf8")));
  }
  throw new Error("No config found. Copy config/allbot.config.example.json to config/allbot.config.json");
}

export function validateConfig(cfg) {
  if (!cfg || !Array.isArray(cfg.bots) || cfg.bots.length === 0) {
    throw new Error("Config must contain a non-empty bots array");
  }
  const seen = new Set();
  for (const bot of cfg.bots) {
    if (!/^[a-z0-9-]+$/.test(bot.id || "")) throw new Error(`Invalid bot id: ${bot.id}`);
    if (seen.has(bot.id)) throw new Error(`Duplicate bot id: ${bot.id}`);
    seen.add(bot.id);
    if (!bot.name) throw new Error(`Bot ${bot.id} needs a name`);
    const engine = getEngine(bot.engine);
    if (!engine) throw new Error(`Bot ${bot.id} uses unknown engine: ${bot.engine}`);
    if (engine.status === "unavailable") {
      throw new Error(`Bot ${bot.id} uses ${bot.engine}, which cannot be connected yet`);
    }
    bot.role = bot.role || "";
    bot.workspace = bot.workspace || `data/workspaces/${bot.id}`;
  }
  cfg.timeoutMs = cfg.timeoutMs || 300000;
  cfg.maxOutputBytes = cfg.maxOutputBytes || 1048576;
  return cfg;
}
