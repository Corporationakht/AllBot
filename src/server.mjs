import { createServer } from "node:http";
import { readFile, writeFile, mkdir, readdir, stat } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import { join, extname, basename, isAbsolute } from "node:path";
import { loadConfig, saveConfig, botFromInput, ROOT } from "./config.mjs";
import { ENGINES, getEngine } from "./engines.mjs";
import { runBot, buildPrompt, checkEngine } from "./runner.mjs";
import { runChiefTurn } from "./delegate.mjs";
import { readHistory, appendHistory, searchHistory, writeHistory } from "./history.mjs";
import { createStore, TEMPLATES, needsApproval, nextRun, usageSummary, pickChiefBot, id, now } from "./store.mjs";
import { loadAuthConfig, publicAuthConfig, createAuthenticator, AuthError } from "./auth.mjs";
import { publicConnectors, connectorDef, runConnector, googleAuthUrl, googleExchangeCode,
  browseUrl, submitForm, SAFE_COMMANDS, runComputer, loadSkills, skillPrompt,
  exportBackup, importBackup, runWithFallback, vapidConfig, sendWebPush, checkUpdate } from "./platform.mjs";
import { installGitHubSkills, removeInstalledSkill, updateInstalledSkill } from "./skill-install.mjs";
import { SECURITY_HEADERS } from "./security.mjs";
import { searchMarketplace, annotateMarketplace, marketplaceEntry, enableConnector } from "./marketplace.mjs";
import { roleForUser, isManager, canSeeBot, publicTeam, ensureSelfMember,
  createInvite, acceptInvite, revokeInvite, updateMemberRole, removeMember } from "./team.mjs";
import { createApiTokenRecord, publicTokenRecord, verifyApiToken, hasScope,
  createWebhookRecord, publicWebhookRecord, deliverWebhooks } from "./public-api.mjs";
import { aggregateUsage, analyticsCsv } from "./analytics.mjs";
import { validateE2eeBlob, E2EE_MAX_BYTES } from "./e2ee.mjs";
import { PROVIDER_PRESETS, normalizeProvider, publicProvider,
  fetchProviderModels, testProvider, runProviderChat } from "./providers.mjs";
import { MCP_CATALOG, normalizeMcpServer, parseMcpImport, publicMcpServer,
  testMcpServer, syncMcpConfigs, mcpEngineStatus } from "./mcp.mjs";
import { gzipSync } from "node:zlib";

const MIME = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript",
  ".json": "application/json", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml",
  ".png": "image/png", ".ico": "image/x-icon", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
  ".gif": "image/gif", ".webp": "image/webp", ".pdf": "application/pdf", ".txt": "text/plain",
  ".md": "text/markdown", ".csv": "text/csv" };
const UPLOAD_TYPES = new Set(Object.keys(MIME).filter((x) =>
  [".png", ".jpg", ".jpeg", ".gif", ".webp", ".pdf", ".txt", ".md", ".csv", ".json"].includes(x)));
const MAX_UPLOAD = 5 * 1024 * 1024;

export function createAllBotServer(config = loadConfig(), options = {}) {
  const auth = loadAuthConfig(options.env || process.env);
  const authenticate = createAuthenticator(auth, options);
  const store = createStore(options);
  if (!auth.clerkEnabled) {
    console.warn("⚠️  Clerk not configured — local/demo mode. Anyone who can reach this server can use your bots. Set CLERK_PUBLISHABLE_KEY (see docs/AUTH-CLERK.md) before exposing it.");
  }
  const memoryPrompt = () => store.data.memory.length
    ? `\nShared memory about the user (use it, do not repeat it unnecessarily):\n` +
      store.data.memory.map((m) => `- ${m.text}`).join("\n") : "";
  const recordUsage = (bot, prompt, text, kind = "chat") => {
    const chars = String(prompt).length + String(text).length;
    store.data.usage.push({ at: now(), botId: bot.id, engine: bot.engine, kind,
      chars, estTokens: Math.ceil(chars / 4) });
    store.data.usage = store.data.usage.slice(-1000);
    store.save();
  };
  let skills = loadSkills(ROOT, options);
  const refreshSkills = () => { skills = loadSkills(ROOT, options); return skills; };
  const audit = (kind, detail) => {
    store.data.audit.unshift({ id: id("aud"), at: now(), kind, detail: String(detail).slice(0, 500) });
    store.data.audit = store.data.audit.slice(0, 500); store.save();
  };
  const runTracked = async (bot, prompt, opts = {}) => {
    const full = prompt + skillPrompt(bot, skills);
    // Attempts: chosen custom provider, fallback providers, then the
    // bot's CLI engine + engine fallbacks. Chief delegation uses this
    // same path, so delegated bots can run on custom providers too.
    const providerById = (pid) => store.data.providers.find((p) => p.id === pid && p.enabled);
    const attempts = [];
    if (bot.providerId && providerById(bot.providerId))
      attempts.push({ label: `provider:${bot.providerId}`,
        run: () => runProviderChat(providerById(bot.providerId),
          { model: bot.providerModel, prompt: full, onChunk: opts.onChunk,
            timeoutMs: config.timeoutMs, fetchImpl: options.fetchImpl }) });
    for (const pid of bot.fallbackProviders || [])
      if (pid !== bot.providerId && providerById(pid))
        attempts.push({ label: `provider:${pid}`,
          run: () => runProviderChat(providerById(pid),
            { prompt: full, onChunk: opts.onChunk,
              timeoutMs: config.timeoutMs, fetchImpl: options.fetchImpl }) });
    if (!attempts.length || bot.providerId)
      attempts.push({ label: bot.engine, run: async () => {
        const r = await runWithFallback(bot, full,
          (b, pr) => runBot(b, pr, { timeoutMs: config.timeoutMs,
            maxOutputBytes: config.maxOutputBytes, onChunk: opts.onChunk }),
          (entry) => { store.data.fallbackLog.unshift(entry);
            store.data.fallbackLog = store.data.fallbackLog.slice(0, 100); store.save();
            audit("fallback", `${bot.id}: ${entry.from} failed (${entry.error})`); });
        return r.text; } });
    let last;
    for (const attempt of attempts) {
      try {
        const text = await attempt.run();
        if (attempt.label !== (bot.providerId ? `provider:${bot.providerId}` : bot.engine))
          audit("fallback-used", `${bot.id} answered via ${attempt.label}`);
        recordUsage({ ...bot, engine: attempt.label }, prompt, text, opts.kind || "chat");
        return text;
      } catch (e) {
        last = e;
        store.data.fallbackLog.unshift({ at: now(), botId: bot.id, from: attempt.label, error: e.message });
        store.data.fallbackLog = store.data.fallbackLog.slice(0, 100); store.save();
        audit("fallback", `${bot.id}: ${attempt.label} failed (${e.message})`);
      }
    }
    throw last || new Error("No engine or provider available");
  };
  const notify = (title, body, botId) => {
    store.data.notifications.unshift({ id: id("ntf"), at: now(), title, body, botId, read: false });
    store.data.notifications = store.data.notifications.slice(0, 100);
    store.save();
    sendWebPush(store, title, body, options.fetchImpl || fetch, options.env || process.env).catch(() => {});
  };
  // Outbound webhooks (feature 7): fire-and-forget, HMAC-signed, SSRF-guarded.
  const emitWebhook = (event, payload) => {
    deliverWebhooks(store, event, payload, options.fetchImpl || fetch).catch(() => {});
  };
  async function runSchedule(schedule) {
    const bot = config.bots.find((b) => b.id === schedule.botId) || config.bots[0];
    appendHistory(bot.id, { from: "user", text: `[Scheduled] ${schedule.prompt}` }, options);
    const text = await runTracked(bot,
      buildPrompt(bot, readHistory(bot.id, options), schedule.prompt) + memoryPrompt(),
      { kind: "schedule" });
    appendHistory(bot.id, { from: "bot", text }, options);
    schedule.lastRunAt = now();
    schedule.nextRunAt = nextRun(schedule);
    store.save();
    notify(`Scheduled: ${schedule.name}`, text.slice(0, 200), bot.id);
    emitWebhook("task.completed", { scheduleId: schedule.id, name: schedule.name,
      botId: bot.id, text: text.slice(0, 2000) });
    return text;
  }
  const timer = setInterval(async () => {
    for (const s of store.data.schedules) {
      if (s.enabled && s.nextRunAt && new Date(s.nextRunAt) <= new Date()) {
        try { await runSchedule(s); } catch (e) { notify(`Scheduled failed: ${s.name}`, e.message, s.botId); }
      }
    }
  }, options.scheduleCheckMs || 30000);
  timer.unref?.();

  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://localhost");
      const send = (code, body, type = "application/json") => {
        res.writeHead(code, { "content-type": type, "cache-control": "no-store", ...SECURITY_HEADERS });
        res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
      };
      if (url.pathname === "/api/health") return send(200, { ok: true, bots: config.bots.length });
      if (url.pathname === "/api/config") return send(200, { auth: publicAuthConfig(auth) });
      const isPublicApi = url.pathname.startsWith("/api/v1/");
      // CSRF / DNS-rebinding guard: mutations must be JSON and same-origin.
      // /api/v1/ is exempt from host/origin checks: it is authenticated by a
      // Bearer API token (no cookies), so external clients can call it.
      if (url.pathname.startsWith("/api/") && req.method !== "GET" && !isPublicApi) {
        const host = String(req.headers.host || "").toLowerCase();
        const allowedHosts = String((options.env || process.env).ALLBOT_ALLOWED_HOSTS || "")
          .split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);
        const hostName = host.replace(/:\d+$/, "").replace(/^\[|\]$/g, "");
        const localHost = ["localhost", "127.0.0.1", "::1"].includes(hostName);
        if (!localHost && !allowedHosts.includes(host) && !allowedHosts.includes(hostName)) {
          return send(403, { error: "Host not allowed. Set ALLBOT_ALLOWED_HOSTS for your domain." });
        }
        const origin = req.headers.origin;
        if (origin) {
          let originHost = "";
          try { originHost = new URL(origin).host.toLowerCase(); } catch { /* reject below */ }
          if (originHost !== host && !allowedHosts.includes(originHost)) {
            return send(403, { error: "Cross-origin request blocked" });
          }
        }
        const ct = String(req.headers["content-type"] || "");
        if (req.headers["content-length"] !== "0" && !ct.includes("application/json")) {
          return send(415, { error: "Content-Type must be application/json" });
        }
      }
      let user = { userId: "local", email: null };
      let role = "owner";
      let apiToken = null;
      if (isPublicApi) {
        // Public API (feature 7): Bearer abt_… token only, scope-checked
        // per endpoint below. Acts as a member (private bots stay hidden).
        apiToken = verifyApiToken(store.data.apiTokens, req.headers.authorization);
        if (!apiToken) return send(401, { error: "Valid API token required (Authorization: Bearer abt_…)" });
        apiToken.lastUsedAt = now(); store.save();
        user = { userId: `api:${apiToken.id}`, email: null };
        role = "member";
        const ct = String(req.headers["content-type"] || "");
        if (req.method !== "GET" && req.headers["content-length"] !== "0" &&
            !ct.includes("application/json")) {
          return send(415, { error: "Content-Type must be application/json" });
        }
      } else if (url.pathname.startsWith("/api/")) {
        try { ({ user } = await authenticate(req)); }
        catch (e) {
          if (e instanceof AuthError) return send(e.status, { error: e.message });
          throw e;
        }
        role = roleForUser(store, user, auth);
        const acceptPath = url.pathname === "/api/team/accept" && req.method === "POST";
        if (role === "none" && !acceptPath &&
            !(url.pathname === "/api/team" && req.method === "GET")) {
          return send(403, { error: "You are not on this AllBot team yet. Ask an owner/admin for an invite, then accept it in 👥 Team.", role });
        }
        // Viewers are read-only: no chat, no config, no mutations
        // (except accepting an invite / presence heartbeat).
        if (role === "viewer" && req.method !== "GET" && !acceptPath &&
            url.pathname !== "/api/sync/heartbeat") {
          return send(403, { error: "Viewer role is read-only", role });
        }
      }
      const visibleBots = () => config.bots.filter((b) => canSeeBot(role, b));
      const readJson = async (limit = 65536) => {
        let raw = "";
        for await (const chunk of req) {
          raw += chunk;
          if (raw.length > limit) throw new Error("body too large");
        }
        return JSON.parse(raw || "{}");
      };
      const publicBot = (b) => { const { env, args, ...rest } = b;
        return { ...rest, engineName: getEngine(b.engine)?.name }; };
      const workspaceDir = (bot) => isAbsolute(bot.workspace) ? bot.workspace : join(ROOT, bot.workspace);

      // ---- bots ----
      if (url.pathname === "/api/bots" && req.method === "GET") return send(200, visibleBots().map(publicBot));
      if (url.pathname === "/api/bots" && req.method === "POST") {
        try {
          const bot = botFromInput(await readJson());
          // Only owner/admin may create private bots (members could not see them).
          if (bot.visibility === "private" && !isManager(role)) bot.visibility = "shared";
          if (config.bots.some((b) => b.id === bot.id)) return send(409, { error: `A bot named "${bot.name}" already exists` });
          config.bots.push(bot); saveConfig(config, options);
          return send(201, publicBot(bot));
        } catch (e) { return send(400, { error: e.message }); }
      }
      const patch = url.pathname.match(/^\/api\/bots\/([a-z0-9-]+)$/);
      if (patch && req.method === "PATCH") {
        const i = config.bots.findIndex((b) => b.id === patch[1]);
        if (i < 0 || !canSeeBot(role, config.bots[i])) return send(404, { error: "bot not found" });
        try {
          const input = await readJson();
          if (input.visibility !== undefined &&
              input.visibility !== (config.bots[i].visibility || "shared") && !isManager(role)) {
            return send(403, { error: "Only owner/admin can change bot visibility", role });
          }
          config.bots[i] = botFromInput(input, config.bots[i]);
          saveConfig(config, options);
          return send(200, publicBot(config.bots[i]));
        } catch (e) { return send(400, { error: e.message }); }
      }
      if (url.pathname === "/api/engines") {
        const checks = await Promise.all(ENGINES.map(checkEngine));
        return send(200, ENGINES.map((e, i) => ({ ...e, ...checks[i] })));
      }

      // ---- shared memory ----
      if (url.pathname === "/api/memory" && req.method === "GET") return send(200, store.data.memory);
      if (url.pathname === "/api/memory" && req.method === "POST") {
        const { text } = await readJson();
        if (!String(text || "").trim()) return send(400, { error: "text is required" });
        const item = { id: id("mem"), text: String(text).trim(), at: now() };
        store.data.memory.push(item); store.save();
        return send(201, item);
      }
      const mem = url.pathname.match(/^\/api\/memory\/([\w-]+)$/);
      if (mem && (req.method === "PATCH" || req.method === "DELETE")) {
        const i = store.data.memory.findIndex((m) => m.id === mem[1]);
        if (i < 0) return send(404, { error: "memory not found" });
        if (req.method === "DELETE") store.data.memory.splice(i, 1);
        else store.data.memory[i].text = String((await readJson()).text || "").trim();
        store.save();
        return send(200, { ok: true });
      }

      // ---- schedules + notifications ----
      if (url.pathname === "/api/schedules" && req.method === "GET") return send(200, store.data.schedules);
      if (url.pathname === "/api/schedules" && req.method === "POST") {
        const b = await readJson();
        if (!b.prompt?.trim()) return send(400, { error: "prompt is required" });
        const schedBot = config.bots.find((x) => x.id === (b.botId || "chief"));
        if (schedBot && !canSeeBot(role, schedBot)) return send(404, { error: "bot not found" });
        const s = { id: id("sch"), name: b.name || "Scheduled task",
          botId: b.botId || "chief", prompt: b.prompt.trim(),
          kind: ["daily", "weekly", "interval"].includes(b.kind) ? b.kind : "daily",
          time: b.time || "09:00", weekday: b.weekday ?? 1,
          everyMinutes: b.everyMinutes || 60, enabled: b.enabled !== false, lastRunAt: null };
        s.nextRunAt = nextRun(s);
        store.data.schedules.push(s); store.save();
        emitWebhook("task.created", { scheduleId: s.id, name: s.name, botId: s.botId });
        return send(201, s);
      }
      const sch = url.pathname.match(/^\/api\/schedules\/([\w-]+)(\/run)?$/);
      if (sch) {
        const s = store.data.schedules.find((x) => x.id === sch[1]);
        if (!s) return send(404, { error: "schedule not found" });
        if (sch[2] && req.method === "POST") {
          try { return send(200, { ok: true, text: await runSchedule(s) }); }
          catch (e) { return send(500, { error: e.message }); }
        }
        if (req.method === "PATCH") {
          Object.assign(s, await readJson());
          s.nextRunAt = nextRun(s); store.save();
          return send(200, s);
        }
        if (req.method === "DELETE") {
          store.data.schedules = store.data.schedules.filter((x) => x.id !== s.id);
          store.save(); return send(200, { ok: true });
        }
      }
      if (url.pathname === "/api/notifications" && req.method === "GET") return send(200, store.data.notifications);
      if (url.pathname === "/api/notifications/read" && req.method === "POST") {
        store.data.notifications.forEach((n) => { n.read = true; }); store.save();
        return send(200, { ok: true });
      }

      // ---- files ----
      const files = url.pathname.match(/^\/api\/bots\/([a-z0-9-]+)\/files(?:\/([^/]+))?$/);
      if (files) {
        const bot = config.bots.find((b) => b.id === files[1]);
        if (!bot || !canSeeBot(role, bot)) return send(404, { error: "bot not found" });
        const dir = join(workspaceDir(bot), "uploads");
        if (req.method === "GET" && !files[2]) {
          await mkdir(dir, { recursive: true });
          const names = await readdir(dir).catch(() => []);
          const list = [];
          for (const name of names) {
            const st = await stat(join(dir, name)).catch(() => null);
            if (st?.isFile()) list.push({ name, size: st.size, at: st.mtime.toISOString() });
          }
          return send(200, list);
        }
        if (req.method === "GET" && files[2]) {
          const name = basename(decodeURIComponent(files[2]));
          const path = join(dir, name);
          if (!existsSync(path)) return send(404, { error: "file not found" });
          res.writeHead(200, { "content-type": MIME[extname(name)] || "application/octet-stream",
            "content-disposition": `attachment; filename="${name}"` });
          return res.end(await readFile(path));
        }
        if (req.method === "POST") {
          try {
            const b = await readJson(MAX_UPLOAD * 2);
            const name = basename(String(b.name || "upload.txt")).replace(/[^\w.\- ]/g, "_");
            if (!UPLOAD_TYPES.has(extname(name).toLowerCase())) {
              return send(400, { error: `File type not allowed: ${extname(name)}` });
            }
            const buf = Buffer.from(String(b.dataBase64 || ""), "base64");
            if (!buf.length || buf.length > MAX_UPLOAD) return send(400, { error: "File empty or over 5 MB" });
            await mkdir(dir, { recursive: true });
            await writeFile(join(dir, name), buf);
            return send(201, { name, size: buf.length, path: join(dir, name) });
          } catch (e) { return send(400, { error: e.message }); }
        }
      }

      // ---- groups ----
      if (url.pathname === "/api/groups" && req.method === "GET") {
        if (isManager(role)) return send(200, store.data.groups);
        const vis = new Set(visibleBots().map((b) => b.id));
        return send(200, store.data.groups
          .map((g) => ({ ...g, botIds: g.botIds.filter((x) => vis.has(x)),
            messages: (g.messages || []).filter((msg) => msg.from === "user" || vis.has(msg.from)) }))
          .filter((g) => g.botIds.length));
      }
      if (url.pathname === "/api/groups" && req.method === "POST") {
        const b = await readJson();
        const botIds = (b.botIds || []).filter((x) => visibleBots().some((bot) => bot.id === x));
        if (botIds.length < 2) return send(400, { error: "Pick at least 2 bots" });
        const g = { id: id("grp"), name: b.name || "Group chat", botIds, messages: [], at: now() };
        store.data.groups.push(g); store.save();
        return send(201, g);
      }
      const grp = url.pathname.match(/^\/api\/groups\/([\w-]+)\/chat$/);
      if (grp && req.method === "POST") {
        const g = store.data.groups.find((x) => x.id === grp[1]);
        if (!g) return send(404, { error: "group not found" });
        const { message } = await readJson();
        if (!message?.trim()) return send(400, { error: "message is required" });
        g.messages.push({ from: "user", text: message.trim(), at: now() });
        res.writeHead(200, { "content-type": "application/x-ndjson", "cache-control": "no-store" });
        const line = (o) => res.write(JSON.stringify(o) + "\n");
        try {
          const members = g.botIds.map((x) => visibleBots().find((b) => b.id === x)).filter(Boolean);
          if (!members.length) { line({ type: "error", error: "No bots in this group are visible to your role" }); return res.end(); }
          const chief = members.find((b) => b.id === "chief") || members[0];
          line({ type: "moderator", text: `${chief.name} moderates: ${members.map((b) => b.name).join(", ")}` });
          for (const bot of members) {
            line({ type: "group-bot", status: "started", botId: bot.id, botName: bot.name, emoji: bot.emoji, icon: bot.icon });
            const text = await runTracked(bot,
              buildPrompt(bot, [], `Group chat "${g.name}". Answer as ${bot.name}, briefly, adding your angle: ${message}`) + memoryPrompt(),
              { kind: "group" });
            g.messages.push({ from: bot.id, botName: bot.name, text, at: now() });
            line({ type: "group-bot", status: "done", botId: bot.id, botName: bot.name, emoji: bot.emoji, icon: bot.icon, text });
          }
          store.save();
          line({ type: "done" });
        } catch (e) { line({ type: "error", error: e.message }); }
        return res.end();
      }

      // ---- approvals ----
      if (url.pathname === "/api/approvals" && req.method === "GET") return send(200, store.data.approvals);
      const appr = url.pathname.match(/^\/api\/approvals\/([\w-]+)\/decide$/);
      if (appr && req.method === "POST") {
        const a = store.data.approvals.find((x) => x.id === appr[1]);
        if (!a) return send(404, { error: "approval not found" });
        const { decision } = await readJson();
        a.status = decision === "approved" ? "approved" : "rejected";
        a.decidedAt = now(); store.save();
        return send(200, a);
      }

      // ---- search, sync, templates, usage ----
      if (url.pathname === "/api/search") {
        return send(200, searchHistory(url.searchParams.get("q") || "", visibleBots(), options));
      }
      if (url.pathname === "/api/sync" && req.method === "GET") {
        return send(200, { ok: true, serverTime: now(), authMode: auth.clerkEnabled ? "clerk" : "local",
          bots: config.bots.length, devices: store.data.devices,
          note: "Same Clerk account + same AllBot server = same bots/history on phone and laptop. Local CLI logins stay on each device." });
      }
      if (url.pathname === "/api/sync/heartbeat" && req.method === "POST") {
        const b = await readJson();
        const name = String(b.device || "device").slice(0, 60);
        const found = store.data.devices.find((d) => d.name === name);
        if (found) found.lastSeenAt = now();
        else store.data.devices.push({ name, lastSeenAt: now() });
        store.save();
        return send(200, { ok: true, devices: store.data.devices });
      }
      if (url.pathname === "/api/templates" && req.method === "GET") return send(200, TEMPLATES);
      const tpl = url.pathname.match(/^\/api\/templates\/([\w-]+)\/create$/);
      if (tpl && req.method === "POST") {
        const t = TEMPLATES.find((x) => x.id === tpl[1]);
        if (!t) return send(404, { error: "template not found" });
        try {
          let bot = botFromInput(t);
          if (config.bots.some((b) => b.id === bot.id)) {
            bot = botFromInput({ ...t, name: `${t.name} 2` });
          }
          config.bots.push(bot); saveConfig(config, options);
          return send(201, publicBot(bot));
        } catch (e) { return send(400, { error: e.message }); }
      }
      if (url.pathname === "/api/usage" && req.method === "GET") return send(200, usageSummary(store));
      if (url.pathname === "/api/usage/settings" && req.method === "PATCH") {
        const b = await readJson();
        if (typeof b.autoPickEngine === "boolean") store.data.settings.autoPickEngine = b.autoPickEngine;
        if (b.quotas && typeof b.quotas === "object") store.data.settings.quotas = b.quotas;
        store.save();
        return send(200, usageSummary(store));
      }


      // ---- marketplace ----
      if (url.pathname === "/api/marketplace" && req.method === "GET") {
        const items = searchMarketplace({ q: url.searchParams.get("q") || "",
          type: url.searchParams.get("type") || "" });
        return send(200, { items: annotateMarketplace(items, store, refreshSkills()), role });
      }
      const mkt = url.pathname.match(/^\/api\/marketplace\/([a-z0-9-]+)\/install$/);
      if (mkt && req.method === "POST") {
        const entry = marketplaceEntry(mkt[1]);
        if (!entry) return send(404, { error: "marketplace item not found" });
        const b = await readJson().catch(() => ({}));
        if (entry.type === "connector") {
          const result = enableConnector(store, entry);
          store.save(); audit("marketplace-connector-enable", entry.connectorId);
          return send(200, result);
        }
        try {
          const result = await installGitHubSkills(
            { source: entry.repo, subfolder: entry.subfolder || undefined,
              branch: entry.branch || undefined,
              selected: Array.isArray(b.selected) && b.selected.length ? b.selected : undefined },
            { ...options, fetchImpl: options.fetchImpl || fetch });
          refreshSkills();
          audit("marketplace-skill-install", `${entry.id} (${entry.repo})`);
          return send(200, { ok: !result.needsSelection, type: "skill", id: entry.id,
            ...result,
            nextStep: result.needsSelection
              ? "This repo contains several skills — pick which to install."
              : "Installed. Enable it per bot in 🎒 Skills." });
        } catch (e) { return send(400, { error: e.message }); }
      }

      // ---- team ----
      if (url.pathname === "/api/team" && req.method === "GET") {
        return send(200, publicTeam(store, role, user));
      }
      if (url.pathname === "/api/team/invites" && req.method === "GET") {
        if (!isManager(role)) return send(403, { error: "Only owner/admin can view invites", role });
        return send(200, publicTeam(store, role, user).invites);
      }
      if (url.pathname === "/api/team/invites" && req.method === "POST") {
        if (!isManager(role)) return send(403, { error: "Only owner/admin can invite members", role });
        const b = await readJson();
        if (role === "admin" && b.role === "owner") {
          return send(403, { error: "Admins cannot invite owners", role });
        }
        try {
          ensureSelfMember(store, user, role);
          const { invite, token } = createInvite(store,
            { email: b.email, role: b.role || "member", invitedBy: user.email || user.userId });
          store.save(); audit("team-invite", `${invite.email} as ${invite.role}`);
          // Token is shown once; only its hash is stored. AllBot sends no
          // email itself — share the accept link with the invitee.
          return send(201, { invite, token, acceptPath: `/?invite=${token}`,
            note: "Share this link/token with the invitee; it is shown only once and expires in 7 days. They must sign in with the invited email." });
        } catch (e) { return send(400, { error: e.message }); }
      }
      const invDel = url.pathname.match(/^\/api\/team\/invites\/([\w-]+)$/);
      if (invDel && req.method === "DELETE") {
        if (!isManager(role)) return send(403, { error: "Only owner/admin can revoke invites", role });
        try {
          const invite = revokeInvite(store, invDel[1]);
          store.save(); audit("team-invite-revoke", invite.email);
          return send(200, { ok: true, invite });
        } catch (e) { return send(404, { error: e.message }); }
      }
      if (url.pathname === "/api/team/accept" && req.method === "POST") {
        const b = await readJson();
        try {
          const result = acceptInvite(store,
            { token: b.token, email: user.email, userId: user.userId });
          store.save(); audit("team-accept", `${result.member.email} as ${result.role}`);
          return send(200, { ok: true, ...result });
        } catch (e) { return send(400, { error: e.message }); }
      }
      const memberRoute = url.pathname.match(/^\/api\/team\/members\/([\w-]+)$/);
      if (memberRoute && (req.method === "PATCH" || req.method === "DELETE")) {
        if (!isManager(role)) return send(403, { error: "Only owner/admin can manage members", role });
        try {
          ensureSelfMember(store, user, role);
          const result = req.method === "PATCH"
            ? updateMemberRole(store, memberRoute[1], (await readJson()).role, role)
            : removeMember(store, memberRoute[1], role);
          store.save(); audit("team-member", `${req.method} ${memberRoute[1]}`);
          return send(200, req.method === "PATCH" ? { ok: true, member: result } : result);
        } catch (e) {
          return send(/not found/.test(e.message) ? 404 : 400, { error: e.message });
        }
      }

      // ---- connectors, browser, computer, skills, backup, push, onboarding, release ----
      // Approvals are bound to the exact action, single-use, 10-minute expiry.
      // A bare approved:true in the same request NEVER approves itself.
      const approveGate = (kind, detail, approvalId) => {
        const action = `${kind}: ${detail}`;
        if (approvalId) {
          const a = store.data.approvals.find((x) => x.id === approvalId);
          const fresh = a && Date.now() - new Date(a.decidedAt || a.at).getTime() < 10 * 60000;
          if (a && a.status === "approved" && a.action === action && !a.usedAt && fresh) {
            a.usedAt = now(); store.save(); audit(kind, detail); return null;
          }
        }
        const a = { id: id("apr"), botId: "chief", action, status: "pending", at: now() };
        store.data.approvals.unshift(a); store.save();
        notify("Approval needed", a.action, "chief");
        return a;
      };
      if (url.pathname === "/api/connectors" && req.method === "GET") return send(200, publicConnectors(store));
      const conn = url.pathname.match(/^\/api\/connectors\/([a-z]+)(?:\/(run|oauth-url|oauth-code))?$/);
      if (conn) {
        const def = connectorDef(conn[1]);
        if (!def) return send(404, { error: "connector not found" });
        if (!conn[2] && req.method === "POST") {
          const b = await readJson();
          const fields = {};
          for (const f of def.fields) if (b.fields?.[f]) fields[f] = String(b.fields[f]);
          store.data.connectors[def.id] = { fields, connectedAt: now() };
          store.save(); audit("connector-connect", def.id);
          return send(200, publicConnectors(store).find((c) => c.id === def.id));
        }
        if (!conn[2] && req.method === "DELETE") {
          delete store.data.connectors[def.id]; store.save();
          audit("connector-disconnect", def.id);
          return send(200, { ok: true });
        }
        if (conn[2] === "oauth-url" && req.method === "POST") {
          const b = await readJson();
          const f = store.data.connectors[def.id]?.fields || {};
          if (!f.clientId) return send(400, { error: "Save Google clientId first" });
          return send(200, { url: googleAuthUrl({ clientId: f.clientId, redirectUri: b.redirectUri }) });
        }
        if (conn[2] === "oauth-code" && req.method === "POST") {
          const b = await readJson();
          try {
            const tok = await googleExchangeCode(store.data.connectors[def.id].fields, b.code,
              b.redirectUri, options.fetchImpl || fetch);
            Object.assign(store.data.connectors[def.id].fields,
              { accessToken: tok.access_token, refreshToken: tok.refresh_token });
            store.data.connectors[def.id].connectedAt = now(); store.save();
            return send(200, { ok: true });
          } catch (e) { return send(400, { error: e.message }); }
        }
        if (conn[2] === "run" && req.method === "POST") {
          const b = await readJson();
          if (def.sensitive.includes(b.action)) {
            const a = approveGate(`connector:${def.id}:${b.action}`,
              JSON.stringify(b.params || {}).slice(0, 200), b.approvalId);
            if (a) return send(202, { approvalRequired: true, approval: a });
          }
          try {
            const result = await runConnector(store, def.id, b.action, b.params || {},
              options.fetchImpl || fetch);
            audit(`connector:${def.id}:${b.action}`, "ok");
            return send(200, { ok: true, result });
          } catch (e) { return send(400, { error: e.message }); }
        }
      }
      if (url.pathname === "/api/browser/open" && req.method === "POST") {
        const b = await readJson();
        try { return send(200, await browseUrl(b.url, options.fetchImpl || fetch)); }
        catch (e) { return send(400, { error: e.message }); }
      }
      if (url.pathname === "/api/browser/form" && req.method === "POST") {
        const b = await readJson();
        const a = approveGate("browser-form", b.action, b.approvalId);
        if (a) return send(202, { approvalRequired: true, approval: a });
        try { return send(200, await submitForm(b, options.fetchImpl || fetch)); }
        catch (e) { return send(400, { error: e.message }); }
      }
      if (url.pathname === "/api/computer/commands") return send(200,
        Object.entries(SAFE_COMMANDS).map(([name, d]) => ({ name, label: d.label })));
      if (url.pathname === "/api/computer/run" && req.method === "POST") {
        const b = await readJson();
        const a = approveGate("computer", b.command, b.approvalId);
        if (a) return send(202, { approvalRequired: true, approval: a });
        try {
          const bot = config.bots.find((x) => x.id === b.botId) || config.bots[0];
          return send(200, runComputer(b.command, { cwd: workspaceDir(bot), approved: true }));
        } catch (e) { return send(400, { error: e.message }); }
      }
      if (url.pathname === "/api/audit") {
        if (!isManager(role)) return send(403, { error: "Only owner/admin can view the audit log", role });
        return send(200, store.data.audit);
      }
      if (url.pathname === "/api/skills" && req.method === "GET") return send(200,
        refreshSkills().map(({ prompt, ...rest }) => rest));
      const skillInstallStream = async (run) => {
        res.writeHead(200, { "content-type": "application/x-ndjson", "cache-control": "no-store" });
        const line = (o) => res.write(JSON.stringify(o) + "\n");
        try {
          const result = await run((p) => line({ type: "progress", ...p }));
          refreshSkills();
          line({ type: "done", ...result,
            skills: skills.map(({ prompt, ...rest }) => rest) });
        } catch (e) { line({ type: "error", error: e.message }); }
        return res.end();
      };
      if (url.pathname === "/api/skills/install" && req.method === "POST") {
        const b = await readJson();
        return skillInstallStream((onProgress) => installGitHubSkills(b,
          { ...options, fetchImpl: options.fetchImpl || fetch, onProgress })
          .then((r) => { audit("skill-install", b.source || b.url || ""); return r; }));
      }
      const skillItem = url.pathname.match(/^\/api\/skills\/([a-z0-9-]+)(\/update)?$/);
      if (skillItem && skillItem[2] && req.method === "POST") {
        return skillInstallStream((onProgress) => updateInstalledSkill(skillItem[1],
          { ...options, fetchImpl: options.fetchImpl || fetch, onProgress })
          .then((r) => { audit("skill-update", skillItem[1]); return r; }));
      }
      if (skillItem && !skillItem[2] && req.method === "DELETE") {
        try {
          const r = removeInstalledSkill(skillItem[1], options);
          for (const bot of config.bots) bot.skills = (bot.skills || []).filter((x) => x !== skillItem[1]);
          saveConfig(config, options); refreshSkills();
          audit("skill-remove", skillItem[1]);
          return send(200, r);
        } catch (e) { return send(404, { error: e.message }); }
      }
      const skillBot = url.pathname.match(/^\/api\/bots\/([a-z0-9-]+)\/skills$/);
      if (skillBot && req.method === "POST") {
        const bot = config.bots.find((b) => b.id === skillBot[1]);
        if (!bot || !canSeeBot(role, bot)) return send(404, { error: "bot not found" });
        const b = await readJson();
        refreshSkills();
        const wanted = (b.skills || []).filter((x) => skills.some((s) => s.id === x));
        const unapproved = wanted.map((x) => skills.find((s) => s.id === x))
          .filter((s) => s.requiresApproval && !(bot.skills || []).includes(s.id)
            && !(b.approvedSkillIds || []).includes(s.id));
        if (unapproved.length) return send(403, {
          error: `Skill contains scripts and needs approval: ${unapproved.map((s) => s.name).join(", ")}`,
          approvalRequired: true,
          skills: unapproved.map((s) => ({ id: s.id, name: s.name, scripts: s.scripts })) });
        bot.skills = wanted;
        saveConfig(config, options);
        return send(200, publicBot(bot));
      }


      // ---- custom third-party providers ----
      const providerState = () => ({ providers: store.data.providers.map(publicProvider),
        presets: PROVIDER_PRESETS,
        bots: visibleBots().map((b) => ({ id: b.id, name: b.name, engine: b.engine,
          providerId: b.providerId || "", providerModel: b.providerModel || "",
          fallbackProviders: b.fallbackProviders || [] })) });
      if (url.pathname === "/api/providers" && req.method === "GET") return send(200, providerState());
      if (url.pathname.startsWith("/api/providers") && req.method !== "GET" && !isManager(role))
        return send(403, { error: "Only owner/admin can manage providers", role });
      if (url.pathname === "/api/providers" && req.method === "POST") {
        try {
          const provider = normalizeProvider(await readJson());
          if (store.data.providers.some((p) => p.id === provider.id))
            return send(409, { error: `Provider "${provider.name}" already exists` });
          store.data.providers.push(provider); store.save();
          audit("provider-add", provider.id);
          return send(201, { provider: publicProvider(provider), ...providerState() });
        } catch (e) { return send(400, { error: e.message }); }
      }
      const providerItem = url.pathname.match(/^\/api\/providers\/([a-z0-9-]+)(\/(test|models))?$/);
      if (providerItem) {
        const i = store.data.providers.findIndex((p) => p.id === providerItem[1]);
        if (i < 0) return send(404, { error: "provider not found" });
        const provider = store.data.providers[i];
        if (providerItem[3] === "test" && req.method === "POST") {
          provider.lastTest = await testProvider(provider, options);
          if (provider.lastTest.models?.length) provider.models = provider.lastTest.models;
          store.save(); audit("provider-test", `${provider.id} ok=${provider.lastTest.ok}`);
          return send(200, { provider: publicProvider(provider), test: provider.lastTest });
        }
        if (providerItem[3] === "models" && req.method === "POST") {
          try {
            provider.models = await fetchProviderModels(provider, options);
            store.save();
            return send(200, { provider: publicProvider(provider), models: provider.models });
          } catch (e) { return send(502, { error: e.message }); }
        }
        if (req.method === "PATCH") {
          try {
            const updated = normalizeProvider(await readJson(), provider);
            store.data.providers[i] = updated; store.save();
            audit("provider-update", `${updated.id} enabled=${updated.enabled}`);
            return send(200, { provider: publicProvider(updated), ...providerState() });
          } catch (e) { return send(400, { error: e.message }); }
        }
        if (req.method === "DELETE") {
          store.data.providers.splice(i, 1);
          for (const bot of config.bots) {
            if (bot.providerId === providerItem[1]) { delete bot.providerId; delete bot.providerModel; }
            bot.fallbackProviders = (bot.fallbackProviders || []).filter((x) => x !== providerItem[1]);
          }
          saveConfig(config, options); store.save();
          audit("provider-remove", providerItem[1]);
          return send(200, { ok: true, ...providerState() });
        }
      }
      const providerBot = url.pathname.match(/^\/api\/bots\/([a-z0-9-]+)\/provider$/);
      if (providerBot && req.method === "POST") {
        if (!isManager(role)) return send(403, { error: "Only owner/admin can assign providers", role });
        const bot = config.bots.find((b) => b.id === providerBot[1]);
        if (!bot || !canSeeBot(role, bot)) return send(404, { error: "bot not found" });
        const b = await readJson();
        const known = (pid) => store.data.providers.some((p) => p.id === pid);
        if (b.providerId && !known(b.providerId)) return send(400, { error: `Unknown provider: ${b.providerId}` });
        if (b.providerId) bot.providerId = b.providerId; else { delete bot.providerId; delete bot.providerModel; }
        if (b.providerModel !== undefined) {
          if (String(b.providerModel).trim()) bot.providerModel = String(b.providerModel).trim();
          else delete bot.providerModel;
        }
        if (Array.isArray(b.fallbackProviders))
          bot.fallbackProviders = b.fallbackProviders.filter(known);
        saveConfig(config, options);
        audit("provider-assign", `${bot.id}: ${bot.providerId || "cli"} ${bot.providerModel || ""}`);
        return send(200, { bot: publicBot(bot), ...providerState() });
      }
      // ---- MCP management ----
      const mcpState = () => ({ servers: store.data.mcp.servers.map(publicMcpServer),
        catalog: MCP_CATALOG.map(({ server, ...rest }) => ({ ...rest, server: publicMcpServer(normalizeMcpServer({ name: rest.id, ...server })) })),
        engines: mcpEngineStatus(), lastSync: store.data.mcp.lastSync,
        bots: visibleBots().map((b) => ({ id: b.id, name: b.name, engine: b.engine, mcpServers: b.mcpServers || [] })) });
      const mcpSync = () => {
        const unapproved = store.data.mcp.servers.filter((s) => s.enabled &&
          s.transport === "stdio" && !s.approvedRun &&
          config.bots.some((b) => (b.mcpServers || []).includes(s.id)));
        if (unapproved.length) throw new Error(
          `Local MCP server needs run approval before sync: ${unapproved.map((s) => s.name).join(", ")}`);
        const r = syncMcpConfigs(store.data.mcp.servers, config.bots, options.mcpHomeDir ? { homeDir: options.mcpHomeDir, managed: store.data.mcp.managed } : { managed: store.data.mcp.managed });
        store.data.mcp.managed = r.managed; store.data.mcp.lastSync = r; store.save();
        audit("mcp-sync", r.results.map((x) => `${x.engine}:${(x.servers || []).join(",") || "-"}`).join(" "));
        return r;
      };
      if (url.pathname === "/api/mcp" && req.method === "GET") return send(200, mcpState());
      if (url.pathname.startsWith("/api/mcp") && req.method !== "GET" && !isManager(role))
        return send(403, { error: "Only owner/admin can manage MCP servers", role });
      if (url.pathname === "/api/mcp" && req.method === "POST") {
        try {
          const b = await readJson();
          const server = normalizeMcpServer({ ...b, enabled: false, approvedRun: false });
          if (store.data.mcp.servers.some((s) => s.id === server.id))
            return send(409, { error: `MCP server "${server.name}" already exists` });
          store.data.mcp.servers.push(server); store.save();
          audit("mcp-add", server.id);
          return send(201, { server: publicMcpServer(server), ...mcpState() });
        } catch (e) { return send(400, { error: e.message }); }
      }
      if (url.pathname === "/api/mcp/import" && req.method === "POST") {
        try {
          const b = await readJson();
          const imported = parseMcpImport(b.json ?? b.config ?? b);
          const added = [], skipped = [];
          for (const s of imported) {
            if (store.data.mcp.servers.some((x) => x.id === s.id)) skipped.push(s.id);
            else { store.data.mcp.servers.push(s); added.push(s.id); }
          }
          store.save(); audit("mcp-import", added.join(","));
          return send(201, { added, skipped, ...mcpState() });
        } catch (e) { return send(400, { error: e.message }); }
      }
      const mcpCatalog = url.pathname.match(/^\/api\/mcp\/catalog\/([a-z0-9-]+)$/);
      if (mcpCatalog && req.method === "POST") {
        const entry = MCP_CATALOG.find((c) => c.id === mcpCatalog[1]);
        if (!entry) return send(404, { error: "catalog entry not found" });
        if (store.data.mcp.servers.some((s) => s.id === entry.id))
          return send(409, { error: `MCP server "${entry.name}" already added` });
        const server = normalizeMcpServer({ name: entry.id, ...entry.server, enabled: false, approvedRun: false });
        store.data.mcp.servers.push(server); store.save();
        audit("mcp-catalog-add", server.id);
        return send(201, { server: publicMcpServer(server), ...mcpState() });
      }
      if (url.pathname === "/api/mcp/sync" && req.method === "POST") {
        try { return send(200, { sync: mcpSync(), ...mcpState() }); }
        catch (e) { return send(403, { error: e.message, approvalRequired: true }); }
      }
      const mcpItem = url.pathname.match(/^\/api\/mcp\/([a-z0-9-]+)(\/test)?$/);
      if (mcpItem) {
        const i = store.data.mcp.servers.findIndex((s) => s.id === mcpItem[1]);
        if (i < 0) return send(404, { error: "MCP server not found" });
        const server = store.data.mcp.servers[i];
        if (mcpItem[2] && req.method === "POST") {
          const b = await readJson();
          if (server.transport === "stdio" && !server.approvedRun && !b.approved)
            return send(403, { error: `Running local MCP command "${server.command}" needs approval`,
              approvalRequired: true, command: server.command, args: server.args });
          if (b.approved) server.approvedRun = true;
          server.lastTest = await testMcpServer(server, options);
          store.save(); audit("mcp-test", `${server.id} ok=${server.lastTest.ok}`);
          return send(200, { server: publicMcpServer(server), test: server.lastTest });
        }
        if (req.method === "PATCH") {
          try {
            const b = await readJson();
            if (b.enabled && server.transport === "stdio" && !server.approvedRun && !b.approved)
              return send(403, { error: `Enabling local MCP command "${server.command}" needs approval`,
                approvalRequired: true, command: server.command, args: server.args });
            const updated = normalizeMcpServer(
              { ...b, approvedRun: b.approved ? true : server.approvedRun }, server);
            store.data.mcp.servers[i] = updated; store.save();
            audit("mcp-update", `${updated.id} enabled=${updated.enabled}`);
            let sync = null; try { sync = mcpSync(); } catch (e) { sync = { error: e.message }; }
            return send(200, { server: publicMcpServer(updated), sync, ...mcpState() });
          } catch (e) { return send(400, { error: e.message }); }
        }
        if (req.method === "DELETE") {
          store.data.mcp.servers.splice(i, 1);
          for (const bot of config.bots) bot.mcpServers = (bot.mcpServers || []).filter((x) => x !== mcpItem[1]);
          saveConfig(config, options); store.save();
          audit("mcp-remove", mcpItem[1]);
          let sync = null; try { sync = mcpSync(); } catch (e) { sync = { error: e.message }; }
          return send(200, { ok: true, sync, ...mcpState() });
        }
      }
      const mcpBot = url.pathname.match(/^\/api\/bots\/([a-z0-9-]+)\/mcp$/);
      if (mcpBot && req.method === "POST") {
        if (!isManager(role)) return send(403, { error: "Only owner/admin can assign MCP servers", role });
        const bot = config.bots.find((b) => b.id === mcpBot[1]);
        if (!bot || !canSeeBot(role, bot)) return send(404, { error: "bot not found" });
        const b = await readJson();
        bot.mcpServers = (b.mcpServers || []).filter((x) =>
          store.data.mcp.servers.some((s) => s.id === x));
        saveConfig(config, options);
        audit("mcp-assign", `${bot.id}: ${bot.mcpServers.join(",")}`);
        let sync = null; try { sync = mcpSync(); } catch (e) { sync = { error: e.message }; }
        return send(200, { bot: publicBot(bot), sync, ...mcpState() });
      }
      if (url.pathname === "/api/backup/export" && req.method === "GET") {
        if (!isManager(role)) return send(403, { error: "Only owner/admin can export backups", role });
        const histories = {};
        for (const b of config.bots) histories[b.id] = readHistory(b.id, options);
        return send(200, exportBackup({ config, store, histories }));
      }
      if (url.pathname === "/api/backup/import" && req.method === "POST") {
        if (!isManager(role)) return send(403, { error: "Only owner/admin can import backups", role });
        try {
          const data = importBackup(await readJson(5 * 1024 * 1024));
          if (data.bots.length) {
            config.bots = data.bots.map((b) => botFromInput(
              { ...b, workspace: `data/workspaces/${String(b.name || "bot").toLowerCase().replace(/[^a-z0-9]+/g, "-")}` }));
            saveConfig(config, options);
          }
          store.data.memory = data.memory; store.data.schedules = data.schedules;
          store.data.groups = data.groups; store.data.settings = { ...store.data.settings, ...data.settings };
          store.save();
          for (const [botId, h] of Object.entries(data.histories)) writeHistory(botId, h, options);
          audit("backup-import", `${data.bots.length} bots`);
          return send(200, { ok: true, bots: config.bots.length });
        } catch (e) { return send(400, { error: e.message }); }
      }
      if (url.pathname === "/api/push/config") return send(200,
        { vapidPublicKey: vapidConfig(options.env || process.env).publicKey || null,
          subscriptions: (store.data.pushSubs || []).length });
      if (url.pathname === "/api/push/subscribe" && req.method === "POST") {
        const sub = await readJson();
        if (!sub.endpoint) return send(400, { error: "endpoint required" });
        store.data.pushSubs = [...(store.data.pushSubs || []).filter((s) => s.endpoint !== sub.endpoint), sub];
        store.save();
        return send(201, { ok: true });
      }
      if (url.pathname === "/api/push/test" && req.method === "POST") {
        notify("AllBot test", "Notifications are working.", "chief");
        return send(200, await sendWebPush(store, "AllBot test", "Notifications are working.",
          options.fetchImpl || fetch, options.env || process.env));
      }
      if (url.pathname === "/api/onboarding" && req.method === "GET") return send(200, store.data.onboarding);
      if (url.pathname === "/api/onboarding" && req.method === "POST") {
        Object.assign(store.data.onboarding, await readJson()); store.save();
        return send(200, store.data.onboarding);
      }
      if (url.pathname === "/api/fallbacks") return send(200, store.data.fallbackLog);
      if (url.pathname === "/api/update-check") return send(200,
        await checkUpdate(options.version || "1.0.0", options.fetchImpl || fetch));

      // ---- screen share audit (feature 5) ----
      // The browser captures frames (getDisplayMedia, user consent) and
      // uploads them via the bot files endpoint; every share/capture/stop
      // and every Chief screenshot request decision lands in the audit log.
      if (url.pathname === "/api/screen/audit" && req.method === "POST") {
        const b = await readJson();
        const action = String(b.action || "");
        if (!["share-start", "capture", "share-stop", "request-approved",
              "request-denied", "auto-frame"].includes(action)) {
          return send(400, { error: "unknown screen action" });
        }
        audit(`screen:${action}`,
          `${user.email || user.userId} bot=${String(b.botId || "-").slice(0, 40)}` +
          (b.detail ? ` ${String(b.detail).slice(0, 200)}` : ""));
        return send(201, { ok: true });
      }

      // ---- E2EE sync blob (feature 6): ciphertext only ----
      if (url.pathname === "/api/e2ee/blob" && req.method === "GET") {
        return send(200, { blob: store.data.e2ee,
          note: "Ciphertext only. Decrypt in the browser with your passphrase; the server cannot read it." });
      }
      if (url.pathname === "/api/e2ee/blob" && req.method === "PUT") {
        try {
          store.data.e2ee = validateE2eeBlob(await readJson(E2EE_MAX_BYTES + 65536));
          store.save(); audit("e2ee-blob-put", user.email || user.userId);
          return send(200, { ok: true, updatedAt: store.data.e2ee.updatedAt });
        } catch (e) { return send(400, { error: e.message }); }
      }
      if (url.pathname === "/api/e2ee/blob" && req.method === "DELETE") {
        if (!isManager(role)) return send(403, { error: "Only owner/admin can delete the sync blob", role });
        store.data.e2ee = null; store.save(); audit("e2ee-blob-delete", user.email || user.userId);
        return send(200, { ok: true });
      }

      // ---- local analytics (feature 9) ----
      if (url.pathname === "/api/analytics" && req.method === "GET") {
        return send(200, aggregateUsage(store));
      }
      if (url.pathname === "/api/analytics.csv" && req.method === "GET") {
        res.writeHead(200, { "content-type": "text/csv",
          "content-disposition": 'attachment; filename="allbot-usage.csv"',
          "cache-control": "no-store", ...SECURITY_HEADERS });
        return res.end(analyticsCsv(store));
      }

      // ---- API tokens + webhooks management (feature 7, session auth) ----
      if (url.pathname === "/api/api-tokens" && req.method === "GET") {
        if (!isManager(role)) return send(403, { error: "Only owner/admin can view API tokens", role });
        return send(200, store.data.apiTokens.map(publicTokenRecord));
      }
      if (url.pathname === "/api/api-tokens" && req.method === "POST") {
        if (!isManager(role)) return send(403, { error: "Only owner/admin can create API tokens", role });
        try {
          const { token, record } = createApiTokenRecord(await readJson());
          store.data.apiTokens.push(record); store.save();
          audit("api-token-create", `${record.name} [${record.scopes.join(",")}]`);
          return send(201, { token, record: publicTokenRecord(record),
            note: "Copy the token now — it is shown only once. Only its hash is stored." });
        } catch (e) { return send(400, { error: e.message }); }
      }
      const tokDel = url.pathname.match(/^\/api\/api-tokens\/([\w-]+)$/);
      if (tokDel && req.method === "DELETE") {
        if (!isManager(role)) return send(403, { error: "Only owner/admin can revoke API tokens", role });
        const rec = store.data.apiTokens.find((t) => t.id === tokDel[1]);
        if (!rec) return send(404, { error: "token not found" });
        rec.revokedAt = now(); store.save(); audit("api-token-revoke", rec.name);
        return send(200, { ok: true, record: publicTokenRecord(rec) });
      }
      if (url.pathname === "/api/webhooks" && req.method === "GET") {
        if (!isManager(role)) return send(403, { error: "Only owner/admin can view webhooks", role });
        return send(200, store.data.webhooks.map(publicWebhookRecord));
      }
      if (url.pathname === "/api/webhooks" && req.method === "POST") {
        if (!isManager(role)) return send(403, { error: "Only owner/admin can create webhooks", role });
        try {
          const { secret, record } = createWebhookRecord(await readJson());
          store.data.webhooks.push(record); store.save();
          audit("webhook-create", record.url);
          return send(201, { secret, record: publicWebhookRecord(record),
            note: "Copy the signing secret now — shown only once. Verify x-allbot-signature: sha256=HMAC_SHA256(secret, rawBody)." });
        } catch (e) { return send(400, { error: e.message }); }
      }
      const wh = url.pathname.match(/^\/api\/webhooks\/([\w-]+)(\/test)?$/);
      if (wh && wh[2] && req.method === "POST") {
        if (!isManager(role)) return send(403, { error: "Only owner/admin can test webhooks", role });
        const hook = store.data.webhooks.find((w) => w.id === wh[1]);
        if (!hook) return send(404, { error: "webhook not found" });
        const [result] = await deliverWebhooks(
          { data: { webhooks: [{ ...hook, events: ["webhook.test"] }] }, save: () => {} },
          "webhook.test", { message: "AllBot webhook test" }, options.fetchImpl || fetch);
        if (result) { const { id: _id, ...delivery } = result; hook.lastDelivery = delivery; }
        store.save();
        return send(200, { ok: !!result?.ok, delivery: result });
      }
      if (wh && !wh[2] && req.method === "DELETE") {
        if (!isManager(role)) return send(403, { error: "Only owner/admin can delete webhooks", role });
        const before = store.data.webhooks.length;
        store.data.webhooks = store.data.webhooks.filter((w) => w.id !== wh[1]);
        if (store.data.webhooks.length === before) return send(404, { error: "webhook not found" });
        store.save(); audit("webhook-delete", wh[1]);
        return send(200, { ok: true });
      }

      // ---- public API v1 (feature 7, Bearer token + scopes) ----
      if (isPublicApi) {
        const needScope = (scope) => hasScope(apiToken, scope)
          ? null : send(403, { error: `API token lacks scope ${scope}` });
        if (url.pathname === "/api/v1/bots" && req.method === "GET") {
          if (needScope("bots:read")) return;
          return send(200, visibleBots().map(publicBot));
        }
        if (url.pathname === "/api/v1/chat" && req.method === "POST") {
          if (needScope("chat:write")) return;
          const b = await readJson();
          const bot = visibleBots().find((x) => x.id === (b.botId || "chief"));
          if (!bot) return send(404, { error: "bot not found" });
          const message = String(b.message || "").trim();
          if (!message) return send(400, { error: "message is required" });
          if (needsApproval(message)) {
            const a = { id: id("apr"), botId: bot.id, action: message, status: "pending", at: now() };
            store.data.approvals.unshift(a); store.save();
            emitWebhook("approval.required", { approvalId: a.id, botId: bot.id, action: message });
            return send(202, { approvalRequired: true, approval: a,
              note: "Sensitive action paused. Approve it in the AllBot UI, then retry via the UI chat." });
          }
          try {
            const history = readHistory(bot.id, options);
            appendHistory(bot.id, { from: "user", text: message }, options);
            const text = await runTracked(bot,
              buildPrompt(bot, history, message + memoryPrompt()), { kind: "api" });
            appendHistory(bot.id, { from: "bot", text }, options);
            emitWebhook("chat.completed", { botId: bot.id, via: "api", text: text.slice(0, 2000) });
            return send(200, { botId: bot.id, text });
          } catch (e) { return send(500, { error: e.message }); }
        }
        if (url.pathname === "/api/v1/tasks" && req.method === "GET") {
          if (needScope("tasks:read")) return;
          return send(200, store.data.schedules);
        }
        if (url.pathname === "/api/v1/tasks" && req.method === "POST") {
          if (needScope("tasks:write")) return;
          const b = await readJson();
          if (!String(b.prompt || "").trim()) return send(400, { error: "prompt is required" });
          const bot = visibleBots().find((x) => x.id === (b.botId || "chief"));
          if (!bot) return send(404, { error: "bot not found" });
          const s = { id: id("sch"), name: b.name || "API task", botId: bot.id,
            prompt: String(b.prompt).trim(),
            kind: ["daily", "weekly", "interval"].includes(b.kind) ? b.kind : "daily",
            time: b.time || "09:00", weekday: b.weekday ?? 1,
            everyMinutes: b.everyMinutes || 60, enabled: b.enabled !== false, lastRunAt: null };
          s.nextRunAt = nextRun(s);
          store.data.schedules.push(s); store.save();
          emitWebhook("task.created", { scheduleId: s.id, name: s.name, botId: s.botId, via: "api" });
          return send(201, s);
        }
        const v1run = url.pathname.match(/^\/api\/v1\/tasks\/([\w-]+)\/run$/);
        if (v1run && req.method === "POST") {
          if (needScope("tasks:write")) return;
          const s = store.data.schedules.find((x) => x.id === v1run[1]);
          if (!s) return send(404, { error: "task not found" });
          try { return send(200, { ok: true, text: await runSchedule(s) }); }
          catch (e) { return send(500, { error: e.message }); }
        }
        return send(404, { error: "unknown /api/v1 endpoint — see docs/openapi.yaml" });
      }

      // ---- chat ----
      const m = url.pathname.match(/^\/api\/bots\/([a-z0-9-]+)\/(messages|chat)$/);
      if (m) {
        const bot = config.bots.find((b) => b.id === m[1]);
        if (!bot || !canSeeBot(role, bot)) return send(404, { error: "bot not found" });
        if (m[2] === "messages") return send(200, readHistory(bot.id, options));
        if (req.method !== "POST") return send(405, { error: "POST only" });
        const body = await readJson();
        const message = String(body.message || "").trim();
        if (!message) return send(400, { error: "message is required" });
        const attachments = Array.isArray(body.attachments) ? body.attachments.slice(0, 5) : [];
        let attachText = "";
        for (const name of attachments) {
          const safe = basename(String(name));
          const path = join(workspaceDir(bot), "uploads", safe);
          if (!existsSync(path)) continue;
          attachText += `\nAttached file: ${path}`;
          if ([".txt", ".md", ".csv", ".json"].includes(extname(safe).toLowerCase())) {
            attachText += `\n--- ${safe} ---\n${readFileSync(path, "utf8").slice(0, 8000)}`;
          } else {
            attachText += " (binary/image file in your workspace; open it with your tools if supported)";
          }
        }
        res.writeHead(200, { "content-type": "application/x-ndjson", "cache-control": "no-store" });
        const line = (obj) => res.write(JSON.stringify(obj) + "\n");
        // Sensitive action gate: pause and ask the user first.
        if (needsApproval(message) && !body.approvalId) {
          const a = { id: id("apr"), botId: bot.id, action: message, status: "pending", at: now() };
          store.data.approvals.unshift(a); store.save();
          emitWebhook("approval.required", { approvalId: a.id, botId: bot.id, action: message });
          line({ type: "approval-required", approval: a });
          return res.end();
        }
        if (body.approvalId) {
          const a = store.data.approvals.find((x) => x.id === body.approvalId);
          if (!a || a.status !== "approved" || a.usedAt || a.botId !== bot.id ||
              a.action !== message ||
              Date.now() - new Date(a.decidedAt || a.at).getTime() >= 10 * 60000) {
            line({ type: "error", error: "Action not approved." });
            return res.end();
          }
          a.usedAt = now(); store.save();
        }
        const tool = message.match(/^\/(browse|computer|connector)\s+(.+)$/s);
        if (tool) {
          appendHistory(bot.id, { from: "user", text: message }, options);
          try {
            let out;
            if (tool[1] === "browse") {
              const page = await browseUrl(tool[2].trim(), options.fetchImpl || fetch);
              out = `**${page.title || page.url}**\n\n${page.text.slice(0, 3000)}`;
            } else if (tool[1] === "computer") {
              const a = approveGate("computer", tool[2].trim(), body.approvalId);
              if (a) { line({ type: "approval-required", approval: a }); return res.end(); }
              out = runComputer(tool[2].trim(), { cwd: workspaceDir(bot), approved: true }).output;
            } else {
              const [cid, action, ...rest] = tool[2].trim().split(/\s+/);
              const def = connectorDef(cid);
              if (def?.sensitive.includes(action)) {
                const a = approveGate(`connector:${cid}:${action}`, rest.join(" "), body.approvalId);
                if (a) { line({ type: "approval-required", approval: a }); return res.end(); }
              }
              const params = rest.length ? JSON.parse(rest.join(" ")) : {};
              out = JSON.stringify(await runConnector(store, cid, action, params,
                options.fetchImpl || fetch), null, 2).slice(0, 6000);
            }
            appendHistory(bot.id, { from: "bot", text: out }, options);
            line({ type: "done", text: out });
          } catch (e) { line({ type: "error", error: e.message }); }
          return res.end();
        }
        const history = readHistory(bot.id, options);
        appendHistory(bot.id, { from: "user", text: message, attachments }, options);
        try {
          const effective = bot.id === "chief" ? pickChiefBot(bot, visibleBots(), store) : bot;
          const run = (b, prompt, { delegated = false } = {}) => runTracked(b, prompt, {
            onChunk: delegated ? undefined : (t) => line({ type: "chunk", text: t }) });
          let text;
          // Chief may request a screenshot (feature 5): ending a reply with
          // the marker makes the UI ask the user for consent — it never
          // captures silently.
          const screenHint = bot.id === "chief"
            ? "[System note: if you genuinely need to see the user's screen to help, end your reply with the exact marker [[ALLBOT_SCREENSHOT]] and briefly say why. The user must approve before anything is captured.]\n"
            : "";
          const fullMessage = screenHint + message + attachText + memoryPrompt();
          if (bot.id === "chief") {
            text = await runChiefTurn({
              chief: effective, bots: visibleBots(), message: fullMessage, history, buildPrompt,
              emit: (evt) => {
                if (evt.status === "started") appendHistory(evt.botId, { from: "user", text: `[Delegated by Chief] ${evt.task}` }, options);
                line(evt);
              },
              run: async (b, prompt, opts) => {
                const out = await run(b, prompt, opts);
                if (opts?.delegated) appendHistory(b.id, { from: "bot", text: out }, options);
                return out;
              },
            });
          } else {
            text = await run(bot, buildPrompt(bot, history, fullMessage));
          }
          appendHistory(bot.id, { from: "bot", text }, options);
          emitWebhook("chat.completed", { botId: bot.id, via: "ui", text: text.slice(0, 2000) });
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
      // Perf (feature 10): cache static assets briefly (images longer) and
      // gzip text assets. HTML stays no-store so UI updates land at once;
      // JS/CSS get 5 min (no content hashing yet, so keep it short).
      const ext = extname(file);
      const cache = ext === ".html" ? "no-store"
        : [".png", ".ico", ".jpg", ".jpeg", ".gif", ".webp", ".svg"].includes(ext)
          ? "public, max-age=86400" : "public, max-age=300";
      const headers = { "content-type": MIME[ext] || "text/plain",
        "cache-control": cache, ...SECURITY_HEADERS };
      const compressible = [".html", ".css", ".js", ".json", ".webmanifest", ".svg", ".md", ".txt"].includes(ext);
      if (compressible && data.length > 1024 &&
          String(req.headers["accept-encoding"] || "").includes("gzip")) {
        headers["content-encoding"] = "gzip";
        headers.vary = "accept-encoding";
        res.writeHead(200, headers);
        return res.end(gzipSync(data));
      }
      res.writeHead(200, headers);
      return res.end(data);
    } catch (e) {
      if (!res.headersSent) { res.writeHead(500, { "content-type": "application/json" }); }
      res.end(JSON.stringify({ error: e.message }));
    }
  });
  server.on("close", () => clearInterval(timer));
  return server;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const port = Number(process.env.PORT || 8787);
  const host = process.env.HOST || "127.0.0.1";
  createAllBotServer().listen(port, host, () =>
    console.log(`AllBot listening on http://${host}:${port}`));
}
