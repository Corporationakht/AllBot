/* AllBot features: memory, schedules, files, voice, groups, approvals,
   history search, sync, templates, usage. Uses api()/bots/current from app.js. */
const F = (s) => document.querySelector(s);
const escF = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
async function j(path, opts = {}) {
  const r = await api(path, opts);
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || r.status);
  return data;
}
function openFeature(title, html) {
  F("#featureTitle").textContent = title;
  F("#featureBody").innerHTML = html;
  const d = F("#featureDialog");
  if (!d.open) d.showModal();
  return F("#featureBody");
}
const row = (title, sub, actions = "") =>
  `<div class="feature-row"><div><strong>${String(title).includes("<img") ? title : escF(title)}</strong><small>${escF(sub)}</small></div><div>${actions}</div></div>`;

/* ---------- templates ---------- */
F("#templatesBtn").onclick = async () => {
  const list = await j("/api/templates");
  const body = openFeature("🧩 Bot templates",
    list.map((t) => row(`<img class="template-icon" src="${escF(t.icon || "bots/custom.png")}" alt=""> ${t.name}`, t.role,
      `<button class="primary-btn" data-tpl="${t.id}">＋ Add</button>`)).join(""));
  body.querySelectorAll("[data-tpl]").forEach((b) => b.onclick = async () => {
    const bot = await j(`/api/templates/${b.dataset.tpl}/create`, { method: "POST", body: "{}" });
    bots = await j("/api/bots");
    F("#featureDialog").close();
    selectBot(bots.find((x) => x.id === bot.id) || bot);
    logActivity(`Template bot ${bot.name} created`);
  });
};

/* ---------- shared memory ---------- */
F("#memoryBtn").onclick = async () => {
  const list = await j("/api/memory");
  const body = openFeature("🧠 Shared memory",
    `<p class="muted">Chief saves preferences/facts here; every bot reads them.</p>
     <div class="inline-form"><input id="memText" placeholder="e.g. User prefers short Indonesian replies">
     <button id="memAdd" class="primary-btn">Save</button></div>` +
    (list.length ? list.map((m) => row(m.text, new Date(m.at).toLocaleString(),
      `<button class="ghost-btn" data-edit="${m.id}">Edit</button>
       <button class="ghost-btn" data-del="${m.id}">Delete</button>`)).join("")
      : '<p class="muted">No memory yet.</p>'));
  body.querySelector("#memAdd").onclick = async () => {
    await j("/api/memory", { method: "POST", body: JSON.stringify({ text: body.querySelector("#memText").value }) });
    F("#memoryBtn").click();
  };
  body.querySelectorAll("[data-del]").forEach((b) => b.onclick = async () => {
    await j(`/api/memory/${b.dataset.del}`, { method: "DELETE" }); F("#memoryBtn").click();
  });
  body.querySelectorAll("[data-edit]").forEach((b) => b.onclick = async () => {
    const text = prompt("Edit memory:");
    if (text) await j(`/api/memory/${b.dataset.edit}`, { method: "PATCH", body: JSON.stringify({ text }) });
    F("#memoryBtn").click();
  });
};

/* ---------- schedules ---------- */
F("#schedulesBtn").onclick = async () => {
  const list = await j("/api/schedules");
  const body = openFeature("⏰ Scheduled tasks",
    `<div class="inline-form wrap">
       <input id="schName" placeholder="Name"><input id="schPrompt" placeholder="Prompt for the bot">
       <select id="schBot">${bots.map((b) => `<option value="${b.id}">${escF(b.name)}</option>`).join("")}</select>
       <select id="schKind"><option value="daily">Daily</option><option value="weekly">Weekly</option>
       <option value="interval">Interval</option></select>
       <input id="schTime" type="time" value="09:00">
       <input id="schEvery" type="number" value="60" min="1" title="Every minutes">
       <select id="schWeekday" title="Weekday">${["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map((d,i)=>`<option value="${i}" ${i===1?"selected":""}>${d}</option>`).join("")}</select>
       <button id="schAdd" class="primary-btn">Add</button></div>` +
    (list.length ? list.map((s) => row(s.name,
      `${s.kind} · next ${s.nextRunAt ? new Date(s.nextRunAt).toLocaleString() : "-"} · ${s.prompt}`,
      `<button class="ghost-btn" data-run="${s.id}">Run now</button>
       <button class="ghost-btn" data-toggle="${s.id}">${s.enabled ? "Pause" : "Resume"}</button>
       <button class="ghost-btn" data-del="${s.id}">Delete</button>`)).join("")
      : '<p class="muted">No schedules yet.</p>'));
  body.querySelector("#schAdd").onclick = async () => {
    await j("/api/schedules", { method: "POST", body: JSON.stringify({
      name: body.querySelector("#schName").value, prompt: body.querySelector("#schPrompt").value,
      botId: body.querySelector("#schBot").value, kind: body.querySelector("#schKind").value,
      time: body.querySelector("#schTime").value,
      everyMinutes: Number(body.querySelector("#schEvery").value), weekday: Number(body.querySelector("#schWeekday").value) }) });
    F("#schedulesBtn").click();
  };
  body.querySelectorAll("[data-run]").forEach((b) => b.onclick = async () => {
    b.textContent = "Running…";
    await j(`/api/schedules/${b.dataset.run}/run`, { method: "POST", body: "{}" });
    refreshPanels(); F("#schedulesBtn").click();
  });
  body.querySelectorAll("[data-toggle]").forEach((b) => b.onclick = async () => {
    const s = list.find((x) => x.id === b.dataset.toggle);
    await j(`/api/schedules/${s.id}`, { method: "PATCH", body: JSON.stringify({ enabled: !s.enabled }) });
    F("#schedulesBtn").click();
  });
  body.querySelectorAll("[data-del]").forEach((b) => b.onclick = async () => {
    await j(`/api/schedules/${b.dataset.del}`, { method: "DELETE" }); F("#schedulesBtn").click();
  });
};

/* ---------- approvals ---------- */
F("#approvalsBtn").onclick = async () => {
  const list = await j("/api/approvals");
  const body = openFeature("✅ Action approvals",
    `<p class="muted">Bots pause before sensitive actions (send/post/delete/pay/deploy). You decide.</p>` +
    (list.length ? list.map((a) => row(`${a.status} · ${a.botId}`, a.action,
      a.status === "pending"
        ? `<button class="primary-btn" data-ok="${a.id}">Approve &amp; run</button>
           <button class="ghost-btn" data-no="${a.id}">Reject</button>` : "")).join("")
      : '<p class="muted">No approval requests.</p>'));
  body.querySelectorAll("[data-ok]").forEach((b) => b.onclick = async () => {
    await j(`/api/approvals/${b.dataset.ok}/decide`,
      { method: "POST", body: JSON.stringify({ decision: "approved" }) });
    F("#featureDialog").close();
    const p = window.__pendingApproval;
    if (p && p.approval.id === b.dataset.ok) {
      window.__approvalId = b.dataset.ok;
      F("#input").value = p.message;
      F("#composer").requestSubmit();
      setTimeout(() => { window.__approvalId = undefined; }, 500);
    }
    refreshPanels();
  });
  body.querySelectorAll("[data-no]").forEach((b) => b.onclick = async () => {
    await j(`/api/approvals/${b.dataset.no}/decide`,
      { method: "POST", body: JSON.stringify({ decision: "rejected" }) });
    F("#approvalsBtn").click(); refreshPanels();
  });
};

/* ---------- history search ---------- */
F("#historySearchBtn").onclick = () => {
  const body = openFeature("🔍 Search history",
    `<div class="inline-form"><input id="hq" placeholder="Search all bots…">
     <button id="hgo" class="primary-btn">Search</button></div><div id="hres"></div>`);
  const go = async () => {
    const list = await j(`/api/search?q=${encodeURIComponent(body.querySelector("#hq").value)}`);
    body.querySelector("#hres").innerHTML = list.length
      ? list.map((h) => row(`${h.botName} · ${h.from}`, h.text.slice(0, 220))).join("")
      : '<p class="muted">No matches.</p>';
  };
  body.querySelector("#hgo").onclick = go;
  body.querySelector("#hq").onkeydown = (e) => { if (e.key === "Enter") go(); };
  body.querySelector("#hq").focus();
};

/* ---------- group chat ---------- */
F("#groupsBtn").onclick = async () => {
  const list = await j("/api/groups");
  const body = openFeature("👥 Group chat",
    `<p class="muted">Several bots in one room. Chief moderates, each bot answers in turn.</p>
     <div class="inline-form wrap"><input id="gName" placeholder="Group name">
     ${bots.map((b) => `<label class="check"><input type="checkbox" class="gBot" value="${b.id}" ${["chief", "research"].includes(b.id) ? "checked" : ""}> ${escF(b.name)}</label>`).join("")}
     <button id="gAdd" class="primary-btn">Create group</button></div>` +
    list.map((g) => row(g.name, g.botIds.join(", "),
      `<button class="primary-btn" data-open="${g.id}">Open</button>`)).join(""));
  body.querySelector("#gAdd").onclick = async () => {
    await j("/api/groups", { method: "POST", body: JSON.stringify({
      name: body.querySelector("#gName").value || "Group chat",
      botIds: [...body.querySelectorAll(".gBot:checked")].map((x) => x.value) }) });
    F("#groupsBtn").click();
  };
  body.querySelectorAll("[data-open]").forEach((b) => b.onclick = () => openGroup(list.find((g) => g.id === b.dataset.open)));
};
function openGroup(g) {
  const body = openFeature(`👥 ${g.name}`,
    `<div id="gMsgs">${g.messages.map((m) =>
      `<div class="msg ${m.from === "user" ? "user" : ""}"><strong>${escF(m.botName || m.from)}:</strong> ${escF(m.text)}</div>`).join("")}</div>
     <div class="inline-form"><input id="gInput" placeholder="Message the group…">
     <button id="gSend" class="primary-btn">Send</button></div>`);
  body.querySelector("#gSend").onclick = async () => {
    const message = body.querySelector("#gInput").value.trim();
    if (!message) return;
    body.querySelector("#gMsgs").insertAdjacentHTML("beforeend",
      `<div class="msg user"><strong>You:</strong> ${escF(message)}</div>`);
    const res = await api(`/api/groups/${g.id}/chat`, { method: "POST", body: JSON.stringify({ message }) });
    const reader = res.body.getReader(); const dec = new TextDecoder(); let buf = "";
    for (;;) {
      const { done, value } = await reader.read(); if (done) break;
      buf += dec.decode(value, { stream: true });
      const lines = buf.split("\n"); buf = lines.pop();
      for (const line of lines) {
        if (!line.trim()) continue;
        const e = JSON.parse(line);
        if (e.type === "moderator") body.querySelector("#gMsgs").insertAdjacentHTML("beforeend",
          `<p class="muted">🧭 ${escF(e.text)}</p>`);
        if (e.type === "group-bot" && e.status === "done") body.querySelector("#gMsgs").insertAdjacentHTML("beforeend",
          `<div class="msg"><img class="template-icon" src="${escF(e.icon || "bots/custom.png")}" alt=""> <strong>${escF(e.botName)}:</strong> ${escF(e.text)}</div>`);
        if (e.type === "error") body.querySelector("#gMsgs").insertAdjacentHTML("beforeend",
          `<p class="error-text">${escF(e.error)}</p>`);
      }
    }
  };
}

/* ---------- files + voice ---------- */
window.__attachments = [];
F("#attachBtn").onclick = () => F("#fileInput").click();
F("#fileInput").onchange = async (e) => {
  const file = e.target.files[0];
  if (!file || !current) return;
  if (file.size > 5 * 1024 * 1024) { alert("File over 5 MB."); return; }
  const buf = new Uint8Array(await file.arrayBuffer());
  let bin = ""; buf.forEach((b) => { bin += String.fromCharCode(b); });
  try {
    const up = await j(`/api/bots/${current.id}/files`, { method: "POST",
      body: JSON.stringify({ name: file.name, dataBase64: btoa(bin) }) });
    window.__attachments.push(up.name);
    F("#attachInfo").textContent = `📎 ${up.name}`;
    refreshPanels();
  } catch (err) { alert(err.message); }
};
F("#micBtn").onclick = () => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { alert("Voice input is not supported in this browser. Try Chrome/Edge, or type instead."); return; }
  const rec = new SR();
  rec.lang = navigator.language || "id-ID";
  rec.onresult = (e) => { F("#input").value += e.results[0][0].transcript; F("#input").focus(); };
  rec.onerror = () => alert("Voice input failed or was blocked.");
  rec.start();
  F("#micBtn").textContent = "🔴";
  rec.onend = () => { F("#micBtn").textContent = "🎤"; };
};
window.__speak = false;
F("#speakBtn").onclick = () => {
  if (!("speechSynthesis" in window)) { alert("Text-to-speech is not supported in this browser."); return; }
  window.__speak = !window.__speak;
  F("#speakBtn").textContent = window.__speak ? "🔊" : "🔇";
  if (!window.__speak) speechSynthesis.cancel();
};
F("#speakBtn").textContent = "🔇";

/* ---------- right panels: notifications, usage, sync, files ---------- */
async function refreshPanels() {
  try {
    const [notifs, usage, sync] = await Promise.all([
      j("/api/notifications"), j("/api/usage"), j("/api/sync")]);
    const unread = notifs.filter((n) => !n.read).length;
    F("#notifications").innerHTML = notifs.length
      ? notifs.slice(0, 5).map((n) => row(n.title, n.body)).join("")
      : '<p class="muted">No notifications.</p>';
    if (unread && Notification?.permission === "granted") {
      new Notification("AllBot", { body: notifs[0].title });
    }
    const engines = Object.entries(usage.byEngine);
    F("#usageInfo").innerHTML =
      (engines.length ? engines.map(([e, u]) => row(e,
        `${u.runs} runs · ~${u.estTokens.toLocaleString()} est. tokens`)).join("")
        : '<p class="muted">No runs recorded yet.</p>') +
      `<p class="muted">${escF(usage.note)}</p>`;
    F("#autoPick").checked = usage.autoPickEngine;
    F("#syncInfo").innerHTML = row(`Mode: ${sync.authMode}`,
      `${sync.bots} bots · devices: ${sync.devices.map((d) => d.name).join(", ") || "-"}`) +
      `<p class="muted">${escF(sync.note)}</p>`;
    const approvals = await j("/api/approvals");
    const pending = approvals.filter((a) => a.status === "pending").length;
    F("#approvalCount").textContent = pending ? `(${pending})` : "";
    if (current) {
      const files = await j(`/api/bots/${current.id}/files`);
      F("#botFiles").innerHTML = files.length
        ? files.map((f) => row(f.name, `${Math.round(f.size / 1024)} KB`,
          `<button class="ghost-btn" data-dl="${escF(f.name)}">Download</button>`)).join("")
        : '<p class="muted">No files yet. Use 📎 in the composer.</p>';
    }
    F("#botFiles").querySelectorAll("[data-dl]").forEach((b) => b.onclick = async () => {
      const res = await api(`/api/bots/${current.id}/files/${encodeURIComponent(b.dataset.dl)}`);
      if (!res.ok) { alert("Download failed."); return; }
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a"); a.href = url; a.download = b.dataset.dl; a.click();
      URL.revokeObjectURL(url);
    });
  } catch { /* panels retry on next tick */ }
}
F("#notifRead").onclick = async () => {
  await j("/api/notifications/read", { method: "POST", body: "{}" }); refreshPanels();
};
F("#autoPick").onchange = async (e) => {
  await j("/api/usage/settings", { method: "PATCH",
    body: JSON.stringify({ autoPickEngine: e.target.checked }) });
};
async function heartbeat() {
  try {
    await j("/api/sync/heartbeat", { method: "POST", body: JSON.stringify({
      device: /Android|iPhone/.test(navigator.userAgent) ? "Phone" : "Laptop" }) });
  } catch {}
}
setTimeout(() => { heartbeat(); refreshPanels(); }, 800);
setInterval(refreshPanels, 30000);
document.addEventListener("click", (e) => {
  if (e.target.closest(".bot")) setTimeout(refreshPanels, 400);
});
