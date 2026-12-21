const $ = (s) => document.querySelector(s);
let bots = [], engines = [], current = null, authMode = "local", initialized = false, busy = false;
const token = () => sessionStorage.getItem("allbot-token") || "";
const PALETTE = [
  "linear-gradient(135deg,#6d4aff,#3b5bff)", "linear-gradient(135deg,#00b3a4,#0a9d74)",
  "linear-gradient(135deg,#ffb020,#ff7a45)", "linear-gradient(135deg,#ec4899,#8b5cf6)",
  "linear-gradient(135deg,#0ea5e9,#2563eb)", "linear-gradient(135deg,#f43f5e,#f97316)",
];
const botColor = (bot) => PALETTE[[...bot.id].reduce((a, c) => a + c.charCodeAt(0), 0) % PALETTE.length];
const engineOf = (bot) => engines.find((e) => e.id === bot.engine);
const BOT_ICON_ALIASES = { content: "konten", writer: "penulis",
  "research-plus": "research", riset: "research", ketua: "chief" };
function botIcon(bot) {
  if (bot?.icon) return bot.icon;
  const key = String(bot?.id || bot?.name || "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const known = ["chief", "research", "konten", "server", "coding", "penulis", "data", "custom"];
  return `bots/${BOT_ICON_ALIASES[key] || (known.includes(key) ? key : "custom")}.png`;
}
function paintAvatar(el, bot) {
  el.innerHTML = "";
  el.style.background = "#000";
  const img = document.createElement("img");
  img.src = botIcon(bot); img.alt = "";
  img.loading = "lazy"; img.decoding = "async"; img.width = 44; img.height = 44;
  img.onerror = () => { el.textContent = bot?.emoji || "🤖"; el.style.background = bot ? botColor(bot) : PALETTE[0]; };
  el.append(img);
}
const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const themeBtn = $("#theme");
function paintTheme() {
  themeBtn.textContent = document.documentElement.dataset.theme === "dark" ? "☀️" : "🌙";
}
themeBtn.onclick = () => {
  const dark = document.documentElement.dataset.theme !== "dark";
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  localStorage.setItem("allbot-theme", dark ? "dark" : "light");
  paintTheme();
};
document.documentElement.dataset.theme = localStorage.getItem("allbot-theme") ||
  (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
paintTheme();

function headers() {
  return { "content-type": "application/json", "x-allbot-token": token() };
}

async function api(path, opts = {}) {
  const res = await fetch(path, { ...opts, headers: { ...headers(), ...(opts.headers || {}) } });
  if (res.status === 401 && authMode === "token") {
    const t = prompt("AllBot token:");
    if (t) { sessionStorage.setItem("allbot-token", t); return api(path, opts); }
  }
  return res;
}

async function initAuth() {
  const { auth } = await (await fetch("/api/config")).json();
  authMode = auth.mode;
}

function logActivity(text) {
  const list = $("#activity");
  list.querySelector(".muted")?.remove();
  const li = document.createElement("li");
  const time = document.createElement("time");
  time.textContent = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const span = document.createElement("span");
  span.textContent = text;
  li.append(time, span);
  list.prepend(li);
  while (list.children.length > 12) list.lastChild.remove();
}

function renderRich(el, text) {
  el.innerHTML = esc(text)
    .replace(/```([\s\S]*?)```/g, (_, code) => `<pre><code>${code.replace(/^\n/, "")}</code></pre>`)
    .replace(/`([^`\n]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>");
}

function bubble(text, cls = "", bot = current) {
  const row = document.createElement("div");
  row.className = "msg-row " + cls;
  const av = document.createElement("div");
  av.className = "avatar";
  if (cls === "user") { av.textContent = "🧑"; av.style.background = "linear-gradient(135deg,#334155,#0f172a)"; }
  else paintAvatar(av, bot);
  const el = document.createElement("div");
  el.className = "msg";
  renderRich(el, text);
  if (cls !== "user") {
    const copy = document.createElement("button");
    copy.className = "copy"; copy.textContent = "Copy"; copy.type = "button";
    copy.onclick = () => { navigator.clipboard?.writeText(el.innerText); copy.textContent = "Copied"; setTimeout(() => copy.textContent = "Copy", 1200); };
    el.append(copy);
  }
  row.append(av, el);
  $("#messages").append(row);
  $("#messages").scrollTop = $("#messages").scrollHeight;
  return el;
}

const SUGGESTIONS = ["Research the latest AI news and summarize it", "Give me today's plan", "What can you and Research do?"];
function paintSuggestions(show) {
  const box = $("#suggestions");
  box.hidden = !show;
  if (!show) return;
  box.innerHTML = "";
  for (const s of SUGGESTIONS) {
    const chip = document.createElement("button");
    chip.className = "chip"; chip.type = "button"; chip.textContent = s;
    chip.onclick = () => { $("#input").value = s; $("#composer").requestSubmit(); };
    box.append(chip);
  }
}

function paintBotStatus() {
  const pill = $("#botStatus");
  if (!current) { pill.hidden = true; return; }
  const e = engineOf(current);
  pill.hidden = false;
  pill.textContent = !e ? (current.engineName || current.engine)
    : e.installed ? `● ${e.name} ready` : `○ ${e.name} not installed`;
  pill.classList.toggle("on", !!e?.installed);
  const fix = $("#botInstall");
  if (fix) fix.hidden = !e || e.installed || (!e.install && !e.docs);
}

function paintWorkspace() {
  const box = $("#workspaceInfo");
  if (!current) { box.innerHTML = '<p class="muted">Pick a bot to see its folder.</p>'; return; }
  box.innerHTML = "";
  const add = (k, v, code = false) => {
    const label = document.createElement("span"); label.className = "k"; label.textContent = k;
    const val = document.createElement(code ? "code" : "div"); val.textContent = v;
    box.append(label, val);
  };
  add("Bot", current.name);
  add("Engine", current.engineName || current.engine);
  if (current.workspace) add("Folder on this device", current.workspace, true);
  if (current.role) add("Role", current.role);
}

function paintBots(filter = "") {
  const nav = $("#bots");
  nav.innerHTML = "";
  const shown = bots.filter((b) => (b.name + " " + (b.engineName || b.engine)).toLowerCase().includes(filter.toLowerCase()));
  if (!shown.length) nav.innerHTML = '<p class="muted" style="padding:8px">No bots match.</p>';
  for (const bot of shown) {
    const b = document.createElement("button");
    b.className = "bot" + (current?.id === bot.id ? " active" : "");
    b.dataset.id = bot.id;
    const e = engineOf(bot);
    b.innerHTML = `<span class="avatar"></span><span class="meta"><strong></strong><small></small></span><span class="dot${e?.installed ? " on" : ""}" title="${e?.installed ? "CLI ready" : "CLI not installed"}"></span>`;
    paintAvatar(b.querySelector(".avatar"), bot);
    b.querySelector("strong").textContent = bot.name;
    b.querySelector("small").textContent = bot.engineName || bot.engine;
    b.onclick = () => selectBot(bot);
    nav.append(b);
  }
  const picker = $("#botPicker");
  picker.innerHTML = bots.map((b) => `<option value="${b.id}"></option>`).join("");
  [...picker.options].forEach((o, i) => o.textContent = `${bots[i].name} · ${bots[i].engineName || bots[i].engine}`);
  if (current) picker.value = current.id;
}

const tr = (key, fallback) => window.AllBotI18n?.t(key, fallback) ?? fallback;
const installs = {};

function engineRow(e) {
  const row = document.createElement("div");
  row.className = "engine";
  const job = installs[e.id];
  row.innerHTML = `<span class="dot${e.installed ? " on" : ""}"></span><span class="meta"><strong></strong><small></small></span>`;
  row.querySelector("strong").textContent = e.name;
  const small = row.querySelector("small");
  small.textContent = e.version || e.login || e.status || "";
  row.title = e.login || "";
  if (e.installed) {
    const pill = document.createElement("span");
    pill.className = "pill on"; pill.textContent = tr("engineReady", "Ready");
    row.append(pill);
  } else if (job) {
    row.classList.add("installing");
    const secs = Math.round((Date.now() - job.started) / 1000);
    small.textContent = job.error ? job.error : `${tr("engineInstalling", "Installing")} · ${secs}s · ${job.message || ""}`;
    if (job.error) {
      small.classList.add("error-text");
      const retry = document.createElement("button");
      retry.className = "ghost-btn small"; retry.type = "button";
      retry.textContent = tr("install", "Install");
      retry.onclick = () => installEngineUi(e);
      row.append(retry);
    } else {
      const bar = document.createElement("span");
      bar.className = "install-bar"; bar.setAttribute("aria-hidden", "true");
      row.append(bar);
    }
  } else if (e.install) {
    const btn = document.createElement("button");
    btn.className = "ghost-btn small"; btn.type = "button";
    btn.textContent = tr("install", "Install");
    btn.setAttribute("aria-label", `${tr("install", "Install")} ${e.name}`);
    btn.onclick = () => installEngineUi(e);
    row.append(btn);
  } else if (e.docs) {
    const link = document.createElement("a");
    link.className = "ghost-btn small"; link.href = `https://${e.docs}`;
    link.target = "_blank"; link.rel = "noopener";
    link.textContent = tr("engineHowTo", "How to install");
    row.append(link);
  } else {
    const pill = document.createElement("span");
    pill.className = "pill"; pill.textContent = tr("engineNotInstalled", "Not installed");
    row.append(pill);
  }
  return row;
}

function paintEngines() {
  for (const id of ["#enginesList", "#enginesDialogList"]) {
    const box = $(id); if (!box) continue;
    box.innerHTML = "";
    engines.forEach((e) => box.append(engineRow(e)));
  }
  paintBots($("#search").value);
  paintBotStatus();
}

async function loadEngines() {
  try {
    const data = await (await api("/api/engines")).json();
    if (!Array.isArray(data)) return;
    engines = data;
    paintEngines();
  } catch {}
}

async function installEngineUi(e) {
  installs[e.id] = { started: Date.now(), message: "" };
  paintEngines();
  const tick = setInterval(paintEngines, 1000);
  try {
    const res = await api(`/api/engines/${e.id}/install`, { method: "POST", body: "{}" });
    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || res.status);
    const reader = res.body.getReader(), dec = new TextDecoder();
    let buf = "", finished = null;
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      const lines = buf.split("\n"); buf = lines.pop();
      for (const line of lines) {
        if (!line.trim()) continue;
        const evt = JSON.parse(line);
        if (evt.type === "progress") installs[e.id].message = evt.message;
        if (evt.type === "error") throw new Error(evt.error);
        if (evt.type === "done") finished = evt.engine;
      }
    }
    if (!finished) throw new Error(tr("engineInstallStopped", "Install stopped before it finished."));
    delete installs[e.id];
    engines = engines.map((x) => (x.id === finished.id ? finished : x));
    logActivity(`${finished.name} ${finished.installed ? tr("engineInstalledLog", "installed. Sign in by running it once.") : tr("engineNotFoundLog", "installed, but AllBot cannot find it yet. Restart AllBot.")}`);
  } catch (err) {
    installs[e.id] = { ...installs[e.id], error: String(err.message || err) };
  } finally {
    clearInterval(tick);
    paintEngines();
  }
}

async function selectBot(bot) {
  current = bot;
  document.body.classList.add("chatting");
  document.body.classList.remove("panel-open");
  $("#botName").textContent = bot.name;
  $("#botEngine").textContent = `${bot.engineName || bot.engine}${bot.role ? " · " + bot.role.split(".")[0] : ""}`;
  paintAvatar($("#avatar"), bot);
  $("#pickerIcon").src = botIcon(bot);
  $("#botPicker").value = bot.id;
  paintBots($("#search").value);
  paintBotStatus();
  paintWorkspace();
  $("#messages").innerHTML = "";
  const history = await (await api(`/api/bots/${bot.id}/messages`)).json();
  if (!Array.isArray(history)) return;
  paintSuggestions(!history.length);
  if (!history.length) bubble(`Hi, I'm ${bot.name}. ${bot.role || ""}`, "", bot);
  history.forEach((h) => bubble(h.text, h.from === "user" ? "user" : "", bot));
  $("#input").focus();
}

async function init() {
  if (initialized) return;
  initialized = true;
  bots = await (await api("/api/bots")).json();
  if (!Array.isArray(bots)) { initialized = false; bots = []; return; }
  paintBots();
  loadEngines();
  const start = bots.find((b) => b.id === "chief") || bots[0];
  if (start) selectBot(start);
}

const input = $("#input");
function autosize() {
  input.style.height = "auto";
  input.style.height = Math.min(input.scrollHeight, 160) + "px";
}
input.addEventListener("input", autosize);
input.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); $("#composer").requestSubmit(); }
});

$("#composer").onsubmit = async (ev) => {
  ev.preventDefault();
  const message = input.value.trim();
  if (!message || !current || busy) return;
  const bot = current;
  busy = true; $("#send").disabled = true;
  input.value = ""; autosize();
  paintSuggestions(false);
  bubble(message, "user", bot);
  const delegationCards = {};
  const delegationCard = (evt) => {
    let card = delegationCards[evt.botId];
    if (!card) {
      card = document.createElement("div");
      card.className = "delegation";
      $("#messages").append(card);
      delegationCards[evt.botId] = card;
    }
    const label = evt.status === "done" ? "✅ done"
      : evt.status === "error" ? `⚠️ failed${evt.error ? ": " + evt.error : ""}`
      : "⏳ working…";
    card.innerHTML = `<strong><img class="delegation-icon" alt=""> <span class="delegation-title"></span></strong><span></span><small></small>`;
    card.querySelector(".delegation-icon").src = evt.icon || botIcon({ id: evt.botId, name: evt.botName });
    card.querySelector(".delegation-title").textContent =
      `Chief → ${evt.botName} · ${label}`;
    card.querySelector("span").textContent = evt.reason || "";
    card.querySelector("small").textContent = evt.task || "";
    card.classList.toggle("done", evt.status === "done");
    card.classList.toggle("error", evt.status === "error");
    $("#messages").scrollTop = $("#messages").scrollHeight;
  };
  const reply = bubble("", "", bot);
  reply.innerHTML = '<span class="typing"><i></i><i></i><i></i></span>';
  logActivity(`${bot.name} is working…`);
  let text = "";
  try {
    const res = await api(`/api/bots/${bot.id}/chat`, {
      method: "POST", body: JSON.stringify({ message, attachments: window.__attachments || [], approvalId: window.__approvalId || undefined }),
    });
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buf = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      const lines = buf.split("\n"); buf = lines.pop();
      for (const line of lines) {
        if (!line.trim()) continue;
        const evt = JSON.parse(line);
        if (evt.type === "delegation") {
          delegationCard(evt);
          $("#messages").append(reply.parentElement);
          logActivity(`Chief → ${evt.botName}: ${evt.status}`);
        }
        if (evt.type === "chunk") { text += evt.text; renderRich(reply, text); window.__onBotChunk?.(evt.text); }
        if (evt.type === "done") { renderRich(reply, evt.text || text); logActivity(`${bot.name} replied`); window.__attachments = []; const ai=document.querySelector("#attachInfo"); if(ai) ai.textContent=""; if (window.__onBotDone) window.__onBotDone(evt.text || text); else if (window.__speak && evt.text) speechSynthesis?.speak(new SpeechSynthesisUtterance(evt.text)); }
        if (evt.type === "approval-required") { reply.textContent = "⏸️ Approval needed before this action."; window.__pendingApproval = { approval: evt.approval, message, bot }; logActivity("Approval requested"); document.querySelector("#approvalsBtn")?.click(); }
        if (evt.type === "error") { reply.textContent = evt.error; reply.classList.add("error"); logActivity(`${bot.name} hit an error`); }
      }
      $("#messages").scrollTop = $("#messages").scrollHeight;
    }
  } catch (e) {
    reply.textContent = String(e); reply.classList.add("error");
    logActivity(`${bot.name} hit an error`);
  } finally {
    busy = false; $("#send").disabled = false; input.focus();
  }
};

$("#search").addEventListener("input", (e) => paintBots(e.target.value));
$("#botPicker").onchange = (e) => {
  const bot = bots.find((b) => b.id === e.target.value);
  if (bot) selectBot(bot);
};
$("#back").onclick = () => document.body.classList.remove("chatting");
$("#panelToggle").onclick = () => {
  if (innerWidth <= 1180) document.body.classList.toggle("panel-open");
  else document.body.classList.toggle("panel-hidden");
};
$("#enginesBtn").onclick = () => { loadEngines(); $("#enginesDialog").showModal(); };
$("#botInstall").onclick = () => { loadEngines(); $("#enginesDialog").showModal(); };
$("#refreshEngines").onclick = loadEngines;
$("#terminalBtn").onclick = () => $("#terminalDialog").showModal();
$("#shortcutsBtn").onclick = () => $("#shortcutsDialog").showModal();
let editingBot = null;
async function fillEngineOptions(selected) {
  if (!engines.length) await loadEngines();
  const sel = $("#bfEngine");
  sel.innerHTML = "";
  for (const e of engines) {
    const o = document.createElement("option");
    o.value = e.id;
    o.textContent = `${e.name}${e.installed ? " · ready" : ""}`;
    sel.append(o);
  }
  if (selected) sel.value = selected;
}
async function openBotForm(bot = null) {
  editingBot = bot;
  $("#botFormTitle").textContent = bot ? `⚙️ ${bot.name} settings` : "＋ Custom bot";
  $("#botFormHint").textContent = bot
    ? "Swap this bot's engine/model or edit its task. Chat history stays the same."
    : "Create your own bot. Chief can delegate matching tasks to it. Saved on this device.";
  $("#bfName").value = bot?.name || "";
  $("#bfEmoji").value = bot?.emoji || "✨";
  $("#bfIcon").value = botIcon(bot || {});
  $("#bfRole").value = bot?.role || "";
  $("#bfModel").value = bot?.model || "";
  $("#bfWorkspace").value = bot?.workspace || "";
  $("#bfFallbacks").value = (bot?.fallbacks || []).join(", ");
  $("#botFormError").textContent = "";
  await fillEngineOptions(bot?.engine || "claude-code");
  $("#botFormDialog").showModal();
  $("#bfName").focus();
}
$("#newBot").onclick = () => openBotForm();
$("#botSettings").onclick = () => { if (current) openBotForm(current); };
$("#botFormCancel").onclick = () => $("#botFormDialog").close();
$("#botForm").onsubmit = async (ev) => {
  ev.preventDefault();
  const body = {
    name: $("#bfName").value.trim(), emoji: $("#bfEmoji").value.trim(),
    icon: $("#bfIcon").value,
    role: $("#bfRole").value.trim(), engine: $("#bfEngine").value,
    model: $("#bfModel").value.trim(), workspace: $("#bfWorkspace").value.trim(),
    fallbacks: $("#bfFallbacks").value.split(",").map((x) => x.trim()).filter(Boolean),
    skills: editingBot?.skills || [],
  };
  const res = await api(editingBot ? `/api/bots/${editingBot.id}` : "/api/bots", {
    method: editingBot ? "PATCH" : "POST", body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { $("#botFormError").textContent = data.error || "Could not save bot."; return; }
  $("#botFormDialog").close();
  bots = await (await api("/api/bots")).json();
  logActivity(editingBot ? `${data.name} settings saved` : `Custom bot ${data.name} created`);
  selectBot(bots.find((b) => b.id === data.id) || data);
};

document.addEventListener("keydown", (e) => {
  const mod = e.ctrlKey || e.metaKey;
  if (mod && e.key.toLowerCase() === "k") { e.preventDefault(); document.body.classList.remove("chatting"); $("#search").focus(); $("#search").select(); }
  else if (mod && e.key === "/") { e.preventDefault(); $("#shortcutsDialog").showModal(); }
  else if (e.altKey && /^[1-9]$/.test(e.key)) {
    const bot = bots[Number(e.key) - 1];
    if (bot) { e.preventDefault(); selectBot(bot); }
  } else if (e.key === "Escape") {
    document.body.classList.remove("panel-open", "chatting");
  }
});

window.__allbotBusy = () => busy;
let extrasPromise = null;
function loadExtras() {
  extrasPromise ||= (async () => {
    for (const src of ["extras-lib.js", "crypto-sync.js", "extras.js"]) {
      await new Promise((resolve, reject) => {
        const s = document.createElement("script");
        s.src = src; s.onload = resolve; s.onerror = reject;
        document.head.append(s);
      });
    }
  })();
  return extrasPromise;
}
document.querySelectorAll("[data-lazy]").forEach((btn) => {
  btn.addEventListener("click", async () => {
    if (btn.dataset.loaded) return;
    btn.dataset.loaded = "1";
    btn.setAttribute("aria-busy", "true");
    try { await loadExtras(); btn.click(); }
    catch { btn.dataset.loaded = ""; alert("Could not load this feature. Check your connection and retry."); }
    finally { btn.removeAttribute("aria-busy"); }
  }, { capture: true });
});

initAuth().then(init).catch((e) => alert(`AllBot failed to load: ${e.message}`));
