const $ = (s) => document.querySelector(s);
let bots = [], current = null, authMode = "local", clerk = null, initialized = false;
const token = () => sessionStorage.getItem("allbot-token") || "";

async function headers() {
  const h = { "content-type": "application/json", "x-allbot-token": token() };
  if (clerk?.session) h.authorization = `Bearer ${await clerk.session.getToken()}`;
  return h;
}

async function api(path, opts = {}) {
  const res = await fetch(path, { ...opts, headers: { ...(await headers()), ...(opts.headers || {}) } });
  if (res.status === 401 && authMode === "token") {
    const t = prompt("AllBot token:");
    if (t) { sessionStorage.setItem("allbot-token", t); return api(path, opts); }
  }
  if ((res.status === 401 || res.status === 403) && authMode === "clerk") {
    const { error } = await res.clone().json().catch(() => ({}));
    showLogin(error || "Please sign in again.");
  }
  return res;
}

function loadScript(src, attrs = {}) {
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = src; s.async = true; s.crossOrigin = "anonymous";
    Object.entries(attrs).forEach(([k, v]) => s.setAttribute(k, v));
    s.onload = resolve; s.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.head.append(s);
  });
}

function showLogin(error = "") {
  $("#loginScreen").hidden = false;
  document.body.classList.add("signed-out");
  $("#loginError").textContent = error;
  $("#loginLogout").hidden = !clerk?.user;
  if (clerk && !clerk.user) {
    $("#clerkSignIn").innerHTML = "";
    clerk.mountSignIn($("#clerkSignIn"), { fallbackRedirectUrl: location.href });
  }
}

function showApp() {
  $("#loginScreen").hidden = true;
  document.body.classList.remove("signed-out");
  const user = clerk?.user;
  $("#userBar").hidden = !user;
  if (user) {
    $("#userAvatar").src = user.imageUrl || "";
    $("#userName").textContent = user.fullName || user.username || "Signed in";
    $("#userEmail").textContent = user.primaryEmailAddress?.emailAddress || "";
  }
}

async function initAuth() {
  const { auth } = await (await fetch("/api/config")).json();
  authMode = auth.mode;
  if (auth.warning) { $("#authWarning").hidden = false; $("#authWarning").textContent = "⚠️ " + auth.warning; }
  if (authMode !== "clerk") return true;
  const host = new URL(auth.clerkFrontendApiUrl).host;
  await Promise.all([
    loadScript(`https://${host}/npm/@clerk/clerk-js@6/dist/clerk.browser.js`,
      { "data-clerk-publishable-key": auth.clerkPublishableKey }),
    loadScript(`https://${host}/npm/@clerk/ui@1/dist/ui.browser.js`),
  ]);
  clerk = window.Clerk;
  await clerk.load({ ui: { ClerkUI: window.__internal_ClerkUICtor } });
  clerk.addListener(({ user }) => { if (user && !initialized) { showApp(); init(); } });
  if (!clerk.user) { showLogin(); return false; }
  showApp();
  return true;
}

const signOut = async () => { await clerk?.signOut(); location.reload(); };
$("#logoutBtn").onclick = signOut;
$("#loginLogout").onclick = signOut;

function bubble(text, cls = "") {
  const el = document.createElement("div");
  el.className = "msg " + cls;
  el.textContent = text;
  $("#messages").append(el);
  $("#messages").scrollTop = $("#messages").scrollHeight;
  return el;
}

async function selectBot(bot) {
  current = bot;
  document.body.classList.add("chatting");
  document.querySelectorAll(".bot").forEach((b) => b.classList.toggle("active", b.dataset.id === bot.id));
  $("#botName").textContent = bot.name;
  $("#botEngine").textContent = bot.engineName || bot.engine;
  $("#avatar").textContent = bot.emoji || "🤖";
  $("#messages").innerHTML = "";
  const history = await (await api(`/api/bots/${bot.id}/messages`)).json();
  if (!Array.isArray(history)) return;
  if (!history.length) bubble(`Hi, I'm ${bot.name}. ${bot.role || ""}`);
  history.forEach((h) => bubble(h.text, h.from === "user" ? "user" : ""));
}

async function init() {
  if (initialized) return;
  initialized = true;
  bots = await (await api("/api/bots")).json();
  if (!Array.isArray(bots)) { initialized = false; bots = []; return; }
  $("#bots").innerHTML = "";
  for (const bot of bots) {
    const b = document.createElement("button");
    b.className = "bot"; b.dataset.id = bot.id;
    b.innerHTML = `<span class="avatar">${bot.emoji || "🤖"}</span><span><strong></strong><small></small></span>`;
    b.querySelector("strong").textContent = bot.name;
    b.querySelector("small").textContent = bot.engineName || bot.engine;
    b.onclick = () => selectBot(bot);
    $("#bots").append(b);
  }
  if (innerWidth > 720 && bots[0]) selectBot(bots[0]);
}

$("#back").onclick = () => document.body.classList.remove("chatting");
$("#theme").onclick = () => {
  const dark = document.documentElement.dataset.theme !== "dark";
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  localStorage.setItem("allbot-theme", dark ? "dark" : "light");
};
document.documentElement.dataset.theme = localStorage.getItem("allbot-theme") ||
  (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");

$("#enginesBtn").onclick = async () => {
  const engines = await (await api("/api/engines")).json();
  if (!Array.isArray(engines)) return;
  $("#enginesList").innerHTML = engines.map((e) =>
    `<div><strong>${e.installed ? "✅" : "⬜"} ${e.name}</strong> · ${e.status}` +
    `<br><small>${e.version || e.login}</small></div>`).join("");
  $("#enginesDialog").showModal();
};

$("#composer").onsubmit = async (ev) => {
  ev.preventDefault();
  const message = $("#input").value.trim();
  if (!message || !current) return;
  $("#input").value = "";
  bubble(message, "user");
  const reply = bubble("…");
  let text = "";
  try {
    const res = await api(`/api/bots/${current.id}/chat`, {
      method: "POST", body: JSON.stringify({ message }),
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
        if (evt.type === "chunk") { text += evt.text; reply.textContent = text; }
        if (evt.type === "done") reply.textContent = evt.text || text;
        if (evt.type === "error") { reply.textContent = evt.error; reply.classList.add("error"); }
      }
      $("#messages").scrollTop = $("#messages").scrollHeight;
    }
  } catch (e) {
    reply.textContent = String(e); reply.classList.add("error");
  }
};
$("#input").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); $("#composer").requestSubmit(); }
});
initAuth().then((ready) => { if (ready) init(); })
  .catch((e) => showLogin(`Sign-in failed to load: ${e.message}`));
