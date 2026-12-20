import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { join, extname } from "node:path";
import { loadConfig, saveConfig, botFromInput, ROOT } from "./config.mjs";
import { ENGINES, getEngine } from "./engines.mjs";
import { runBot, buildPrompt, checkEngine } from "./runner.mjs";
import { runChiefTurn } from "./delegate.mjs";
import { readHistory, appendHistory } from "./history.mjs";
import { loadAuthConfig, publicAuthConfig, createAuthenticator, AuthError } from "./auth.mjs";

const MIME = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript",
  ".json": "application/json", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml",
  ".png": "image/png", ".ico": "image/x-icon" };

export function createAllBotServer(config = loadConfig(), options = {}) {
  const auth = loadAuthConfig(options.env || process.env);
  const authenticate = createAuthenticator(auth, options);
  if (!auth.clerkEnabled) {
    console.warn("⚠️  Clerk not configured — local/demo mode. Anyone who can reach this server can use your bots. Set CLERK_PUBLISHABLE_KEY (see docs/AUTH-CLERK.md) before exposing it.");
  }
  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://localhost");
      const send = (code, body, type = "application/json") => {
        res.writeHead(code, { "content-type": type, "cache-control": "no-store" });
        res.end(typeof body === "string" ? body : JSON.stringify(body));
      };
      if (url.pathname === "/api/health") return send(200, { ok: true, bots: config.bots.length });
      if (url.pathname === "/api/config") return send(200, { auth: publicAuthConfig(auth) });
      if (url.pathname.startsWith("/api/")) {
        try { await authenticate(req); }
        catch (e) {
          if (e instanceof AuthError) return send(e.status, { error: e.message });
          throw e;
        }
      }
      const readJson = async () => {
        let raw = "";
        for await (const chunk of req) {
          raw += chunk;
          if (raw.length > 65536) throw new Error("body too large");
        }
        return JSON.parse(raw || "{}");
      };
      const publicBot = (b) => ({ ...b, engineName: getEngine(b.engine)?.name });
      if (url.pathname === "/api/bots" && req.method === "GET") {
        return send(200, config.bots.map(publicBot));
      }
      if (url.pathname === "/api/bots" && req.method === "POST") {
        // + Custom bot: create and persist.
        try {
          const bot = botFromInput(await readJson());
          if (config.bots.some((b) => b.id === bot.id)) {
            return send(409, { error: `A bot named "${bot.name}" already exists` });
          }
          config.bots.push(bot);
          saveConfig(config, options);
          return send(201, publicBot(bot));
        } catch (e) { return send(400, { error: e.message }); }
      }
      const patch = url.pathname.match(/^\/api\/bots\/([a-z0-9-]+)$/);
      if (patch && req.method === "PATCH") {
        // Bot settings: swap engine/model, edit role/workspace, persisted.
        const i = config.bots.findIndex((b) => b.id === patch[1]);
        if (i < 0) return send(404, { error: "bot not found" });
        try {
          config.bots[i] = botFromInput(await readJson(), config.bots[i]);
          saveConfig(config, options);
          return send(200, publicBot(config.bots[i]));
        } catch (e) { return send(400, { error: e.message }); }
      }
      if (url.pathname === "/api/engines") {
        const checks = await Promise.all(ENGINES.map(checkEngine));
        return send(200, ENGINES.map((e, i) => ({ ...e, ...checks[i] })));
      }
      const m = url.pathname.match(/^\/api\/bots\/([a-z0-9-]+)\/(messages|chat)$/);
      if (m) {
        const bot = config.bots.find((b) => b.id === m[1]);
        if (!bot) return send(404, { error: "bot not found" });
        if (m[2] === "messages") return send(200, readHistory(bot.id));
        if (req.method !== "POST") return send(405, { error: "POST only" });
        let raw = "";
        for await (const chunk of req) {
          raw += chunk;
          if (raw.length > 65536) return send(413, { error: "message too large" });
        }
        const message = JSON.parse(raw || "{}").message?.trim();
        if (!message) return send(400, { error: "message is required" });
        const history = readHistory(bot.id);
        appendHistory(bot.id, { from: "user", text: message });
        res.writeHead(200, { "content-type": "application/x-ndjson", "cache-control": "no-store" });
        const line = (obj) => res.write(JSON.stringify(obj) + "\n");
        try {
          const run = (b, prompt, { delegated = false } = {}) => runBot(b, prompt, {
            timeoutMs: config.timeoutMs, maxOutputBytes: config.maxOutputBytes,
            // Only Chief's own answer streams into the bubble; delegated
            // work reports through delegation events instead.
            onChunk: delegated ? undefined : (t) => line({ type: "chunk", text: t }),
          });
          let text;
          if (bot.id === "chief") {
            // Chief delegates sub-tasks to Research / custom bots, then
            // combines their results into one answer.
            text = await runChiefTurn({
              chief: bot, bots: config.bots, message, history, buildPrompt,
              emit: (evt) => {
                if (evt.status === "started") {
                  appendHistory(evt.botId, { from: "user", text: `[Delegated by Chief] ${evt.task}` });
                }
                line(evt);
              },
              run: async (b, prompt, opts) => {
                const out = await run(b, prompt, opts);
                if (opts?.delegated) appendHistory(b.id, { from: "bot", text: out });
                return out;
              },
            });
          } else {
            text = await run(bot, buildPrompt(bot, history, message));
          }
          appendHistory(bot.id, { from: "bot", text });
          line({ type: "done", text });
        } catch (e) {
          line({ type: "error", error: e.message });
        }
        return res.end();
      }
      const file = url.pathname === "/" ? "index.html" : url.pathname.slice(1);
      if (!/^[a-z0-9._-]+(\/[a-z0-9._-]+)?$/i.test(file) || file.includes("..")) {
        return send(404, { error: "not found" });
      }
      const data = await readFile(join(ROOT, "public", file)).catch((e) => {
        if (e.code === "ENOENT") return null;
        throw e;
      });
      if (!data) return send(404, { error: "not found" });
      res.writeHead(200, { "content-type": MIME[extname(file)] || "text/plain", "cache-control": "no-store" });
      return res.end(data);
    } catch (e) {
      if (!res.headersSent) { res.writeHead(500, { "content-type": "application/json" }); }
      res.end(JSON.stringify({ error: e.message }));
    }
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const port = Number(process.env.PORT || 8787);
  const host = process.env.HOST || "127.0.0.1";
  createAllBotServer().listen(port, host, () =>
    console.log(`AllBot listening on http://${host}:${port}`));
}
