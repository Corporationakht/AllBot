const $ = (s) => document.querySelector(s);
let bots = [], current = null;
const token = () => sessionStorage.getItem("allbot-token") || "";
const headers = () => ({ "content-type": "application/json", "x-allbot-token": token() });

async function api(path, opts = {}) {
  const res = await fetch(path, { ...opts, headers: { ...headers(), ...(opts.headers || {}) } });
  if (res.status === 401) {
    const t = prompt("AllBot token:");
    if (t) { sessionStorage.setItem("allbot-token", t); return api(path, opts); }
  }
  return res;
}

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
  if (!history.length) bubble(`Hi, I'm ${bot.name}. ${bot.role || ""}`);
  history.forEach((h) => bubble(h.text, h.from === "user" ? "user" : ""));
}

async function init() {
  bots = await (await api("/api/bots")).json();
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
init();
