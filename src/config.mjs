import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { getEngine } from "./engines.mjs";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

// Owner-supplied bot artwork in public/bots/. Bots carry an `icon` path;
// known ids/names infer theirs, custom bots default to the Custom icon.
export const BOT_ICONS = ["chief", "research", "konten", "server",
  "coding", "penulis", "data", "custom"];
const ICON_ALIASES = { content: "konten", writer: "penulis",
  "research-plus": "research", riset: "research", ketua: "chief" };
export function botIcon(bot = {}) {
  const raw = String(bot.icon || "").trim();
  const name = raw.replace(/^bots\//, "").replace(/\.png$/, "");
  if (BOT_ICONS.includes(name)) return `bots/${name}.png`;
  const key = String(bot.id || bot.name || "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `bots/${ICON_ALIASES[key] || (BOT_ICONS.includes(key) ? key : "custom")}.png`;
}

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
    bot.icon = botIcon(bot);
    // Team visibility: "shared" (whole team) or "private" (owner/admin).
    bot.visibility = bot.visibility === "private" ? "private" : "shared";
    bot.role = bot.role || "";
    bot.workspace = bot.workspace || `data/workspaces/${bot.id}`;
  }
  cfg.timeoutMs = cfg.timeoutMs || 300000;
  cfg.maxOutputBytes = cfg.maxOutputBytes || 1048576;
  return cfg;
}

// Where custom bots / engine swaps are persisted. The example config is
// never overwritten; first save creates the real (git-ignored) config.
export function configSavePath(options = {}) {
  return options.configPath || process.env.ALLBOT_CONFIG ||
    join(ROOT, "config/allbot.config.json");
}

export function saveConfig(cfg, options = {}) {
  validateConfig(cfg);
  const path = configSavePath(options);
  mkdirSync(dirname(path), { recursive: true });
  const { bots, timeoutMs, maxOutputBytes } = cfg;
  writeFileSync(path, JSON.stringify({ bots, timeoutMs, maxOutputBytes }, null, 2) + "\n", { mode: 0o600 });
  return path;
}

// Build a bot from UI input (custom bot form / settings swap).
export function botFromInput(input, existing = {}) {
  const name = String(input.name ?? existing.name ?? "").trim();
  if (!name) throw new Error("Bot needs a name");
  const id = existing.id || name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (!/^[a-z0-9-]+$/.test(id)) throw new Error(`Invalid bot name: ${name}`);
  const bot = {
    ...existing,
    id,
    name,
    emoji: String(input.emoji ?? existing.emoji ?? "🤖").trim() || "🤖",
    icon: botIcon({ ...existing, ...input, id }),
    engine: String(input.engine ?? existing.engine ?? "").trim(),
    role: String(input.role ?? existing.role ?? "").trim(),
    workspace: String(input.workspace ?? existing.workspace ?? `data/workspaces/${id}`).trim(),
  };
  bot.fallbacks = Array.isArray(input.fallbacks ?? existing.fallbacks)
    ? (input.fallbacks ?? existing.fallbacks).filter((e) => getEngine(e)) : [];
  bot.skills = Array.isArray(input.skills ?? existing.skills)
    ? (input.skills ?? existing.skills).map(String) : [];
  bot.mcpServers = Array.isArray(input.mcpServers ?? existing.mcpServers)
    ? (input.mcpServers ?? existing.mcpServers).map(String) : [];
  // Custom third-party provider (OpenAI-compatible) chosen per bot.
  const providerId = String(input.providerId ?? existing.providerId ?? "").trim();
  if (providerId) bot.providerId = providerId; else delete bot.providerId;
  const providerModel = String(input.providerModel ?? existing.providerModel ?? "").trim();
  if (providerModel) bot.providerModel = providerModel; else delete bot.providerModel;
  bot.fallbackProviders = Array.isArray(input.fallbackProviders ?? existing.fallbackProviders)
    ? (input.fallbackProviders ?? existing.fallbackProviders).map(String) : [];
  const visibility = String(input.visibility ?? existing.visibility ?? "shared").trim();
  if (!["shared", "private"].includes(visibility)) {
    throw new Error(`Bot visibility must be "shared" or "private", got: ${visibility}`);
  }
  bot.visibility = visibility;
  const model = String(input.model ?? existing.model ?? "").trim();
  if (model) bot.model = model; else delete bot.model;
  const engine = getEngine(bot.engine);
  if (!engine) throw new Error(`Unknown engine: ${bot.engine}`);
  if (engine.status === "unavailable") throw new Error(`${engine.name} cannot be connected yet`);
  return bot;
}
