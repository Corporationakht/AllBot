/* AllBot platform: connectors, browser, computer, skills, onboarding,
   push, backup, fallback, update check. Uses helpers from features.js. */
const PJ = (path, opts={}) => j(path, opts);
const pre = (x) => `<pre class="tool-out">${escF(typeof x==="string"?x:JSON.stringify(x,null,2))}</pre>`;
async function confirmRun(title, fn){
  try { return await fn(false); }
  catch(e){ throw e; }
}
async function gated(path, payload){
  let r = await PJ(path,{method:"POST",body:JSON.stringify(payload)});
  if(r.approvalRequired){
    if(!confirm(`Approve this action?\n\n${r.approval.action}`)) throw new Error("Cancelled");
    await PJ(`/api/approvals/${r.approval.id}/decide`,{method:"POST",body:JSON.stringify({decision:"approved"})});
    r = await PJ(path,{method:"POST",body:JSON.stringify({...payload,approvalId:r.approval.id})});
  }
  return r;
}

/* connectors */
F("#connectorsBtn").onclick = async () => {
  const list = await PJ("/api/connectors");
  const body = openFeature("🔌 Connectors",
    `<p class="muted">Tokens stay on your own AllBot server. Sensitive actions ask approval first. In chat: <code>/connector github me</code></p>`+
    list.map(c=>`<div class="feature-row"><div><strong>${c.icon} ${escF(c.name)}</strong>
      <small>${c.connected?"✅ Connected":"Not connected"} · ${escF(c.help)}</small></div>
      <div><button class="ghost-btn" data-conn="${c.id}">${c.connected?"Edit":"Connect"}</button>
      ${c.connected?`<button class="ghost-btn" data-disc="${c.id}">Disconnect</button>
      <button class="primary-btn" data-run="${c.id}">Test</button>`:""}</div></div>
      <div id="conn-${c.id}"></div>`).join(""));
  body.querySelectorAll("[data-disc]").forEach(b=>b.onclick=async()=>{
    await PJ(`/api/connectors/${b.dataset.disc}`,{method:"DELETE"}); F("#connectorsBtn").click();});
  body.querySelectorAll("[data-run]").forEach(b=>b.onclick=async()=>{
    const c=list.find(x=>x.id===b.dataset.run);
    const action=c.actions.find(a=>!c.sensitive.includes(a))||c.actions[0];
    const box=body.querySelector(`#conn-${c.id}`); box.innerHTML="Running…";
    try{ const params = c.id==="rss"?{url:prompt("Feed/page URL:")||""}:{};
      box.innerHTML=pre((await gated(`/api/connectors/${c.id}/run`,{action,params})).result);
    }catch(e){ box.innerHTML=`<p class="error-text">${escF(e.message)}</p>`; }});
  body.querySelectorAll("[data-conn]").forEach(b=>b.onclick=()=>{
    const c=list.find(x=>x.id===b.dataset.conn); const box=body.querySelector(`#conn-${c.id}`);
    box.innerHTML=`<div class="inline-form wrap">${c.fields.map(f=>
      `<input data-field="${f}" type="${/token|secret|key/i.test(f)?"password":"text"}" placeholder="${f}">`).join("")}
      <button class="primary-btn" data-save="${c.id}">Save locally</button>
      ${c.id==="google"?'<button class="ghost-btn" data-oauth="1">Google OAuth login</button>':""}</div>`;
    box.querySelector("[data-save]").onclick=async()=>{
      const fields={}; box.querySelectorAll("[data-field]").forEach(i=>{if(i.value)fields[i.dataset.field]=i.value;});
      await PJ(`/api/connectors/${c.id}`,{method:"POST",body:JSON.stringify({fields})});
      F("#connectorsBtn").click();};
    const oauth=box.querySelector("[data-oauth]");
    if(oauth) oauth.onclick=async()=>{
      const redirectUri=location.origin+"/oauth/google/callback";
      const {url}=await PJ("/api/connectors/google/oauth-url",{method:"POST",body:JSON.stringify({redirectUri})});
      open(url,"_blank");
      const code=prompt("Paste the code from Google redirect:");
      if(code) await PJ("/api/connectors/google/oauth-code",{method:"POST",body:JSON.stringify({code,redirectUri})});
      F("#connectorsBtn").click();};
  });
};

/* browser agent */
F("#browserBtn").onclick = () => {
  const body=openFeature("🌐 Browser agent",
    `<p class="muted">Open a page, read its text/links/forms. Form submit asks approval. In chat: <code>/browse https://…</code></p>
     <div class="inline-form"><input id="bUrl" placeholder="https://example.com">
     <button id="bGo" class="primary-btn">Open</button></div><div id="bOut"></div>`);
  body.querySelector("#bGo").onclick=async()=>{
    const out=body.querySelector("#bOut"); out.textContent="Opening…";
    try{ const p=await PJ("/api/browser/open",{method:"POST",
        body:JSON.stringify({url:body.querySelector("#bUrl").value})});
      out.innerHTML=`<h4>${escF(p.title||p.url)}</h4><p>${escF(p.text.slice(0,2000))}</p>
        ${p.screenshot?`<p class="muted">Screenshot saved on server: ${escF(p.screenshot)}</p>`:""}
        ${p.links.slice(0,10).map(l=>row(l.text||l.href,l.href)).join("")}
        ${p.forms.map((f,i)=>row(`Form ${f.method.toUpperCase()}`,f.action,
          `<button class="ghost-btn" data-form="${i}">Submit…</button>`)).join("")}`;
      out.querySelectorAll("[data-form]").forEach(btn=>btn.onclick=async()=>{
        const f=p.forms[Number(btn.dataset.form)];
        const raw=prompt("Fields as JSON, e.g. {\"q\":\"hello\"}","{}"); if(raw===null)return;
        const r=await gated("/api/browser/form",{action:f.action,method:f.method,fields:JSON.parse(raw||"{}")});
        out.insertAdjacentHTML("beforeend",pre(r.text));});
    }catch(e){ out.innerHTML=`<p class="error-text">${escF(e.message)}</p>`; }};
};

/* computer control */
F("#computerBtn").onclick = async () => {
  const [cmds,audit]=await Promise.all([PJ("/api/computer/commands"),PJ("/api/audit")]);
  const body=openFeature("🖥️ Computer control",
    `<p class="muted">Safe command list only, approval every run, audit log below. In chat: <code>/computer disk</code></p>`+
    cmds.map(c=>row(c.label,c.name,`<button class="primary-btn" data-cmd="${c.name}">Run</button>`)).join("")+
    `<div id="cOut"></div><h4>Audit log</h4>`+
    (audit.slice(0,10).map(a=>row(a.kind,`${new Date(a.at).toLocaleString()} · ${a.detail}`)).join("")||'<p class="muted">Empty.</p>'));
  body.querySelectorAll("[data-cmd]").forEach(b=>b.onclick=async()=>{
    const out=body.querySelector("#cOut");
    try{ out.innerHTML=pre((await gated("/api/computer/run",{command:b.dataset.cmd,botId:current?.id})).output); }
    catch(e){ out.innerHTML=`<p class="error-text">${escF(e.message)}</p>`; }});
};

/* skills */
async function skillInstallStream(path,payload,onEvent){
  const r=await api(path,{method:"POST",body:JSON.stringify(payload)});
  if(!r.ok) throw new Error((await r.json().catch(()=>({}))).error||r.status);
  const reader=r.body.getReader(), dec=new TextDecoder(); let buf="",done=null;
  for(;;){
    const {value,done:ended}=await reader.read(); if(ended)break;
    buf+=dec.decode(value,{stream:true});
    const lines=buf.split("\n"); buf=lines.pop();
    for(const line of lines){ if(!line.trim())continue;
      const evt=JSON.parse(line); onEvent?.(evt);
      if(evt.type==="error") throw new Error(evt.error);
      if(evt.type==="done") done=evt;
    }
  }
  return done;
}
F("#skillsBtn").onclick = async () => {
  const list=await PJ("/api/skills");
  const body=openFeature("🎒 Skills",
    `<p class="muted">Install a skill from a public GitHub repo, then enable it per bot.
     Markdown skills activate directly; scripts inside a skill are <strong>never run automatically</strong>
     and need your approval before enabling.</p>
     <div class="inline-form wrap">
       <input id="skillSource" placeholder="owner/repo or https://github.com/owner/repo/tree/main/subfolder" style="flex:3">
       <input id="skillBranch" placeholder="branch (optional)">
       <input id="skillSubfolder" placeholder="subfolder (optional)">
       <button id="skillInstall" class="primary-btn">Install from GitHub</button></div>
     <div id="skillProgress"></div><div id="skillCandidates"></div>
     <h4>Installed &amp; built-in skills</h4>`+
    list.map(s=>row(`${s.icon||"🎒"} ${s.name}`,
      `${s.description||""}${s.installed?` · from ${s.source}@${s.branch}${s.commit?` (${String(s.commit).slice(0,7)})`:""}`:" · built-in"}`+
      `${s.requiresApproval?` · ⚠️ scripts: ${(s.scripts||[]).join(", ")}`:""}`,
      bots.map(b=>`<label class="check"><input type="checkbox" data-skill="${s.id}" data-bot="${b.id}"
        ${(b.skills||[]).includes(s.id)?"checked":""}> ${escF(b.name)}</label>`).join(" ")+
      (s.installed?` <button class="ghost-btn" data-skill-update="${s.id}">Update</button>
       <button class="ghost-btn" data-skill-remove="${s.id}">Remove</button>`:""))).join(""));
  const progress=body.querySelector("#skillProgress");
  const runInstall=async(payload)=>{
    progress.innerHTML=`<p class="muted">⏳ Starting…</p>`;
    try{
      const done=await skillInstallStream("/api/skills/install",payload,(evt)=>{
        if(evt.type==="progress") progress.innerHTML=`<p class="muted">⏳ ${escF(evt.message)}</p>`;});
      if(done?.needsSelection){
        progress.innerHTML=`<p class="muted">This repo contains ${done.candidates.length} skills — pick which to install:</p>`;
        const box=body.querySelector("#skillCandidates");
        box.innerHTML=done.candidates.map(c=>`<label class="check">
          <input type="checkbox" data-candidate="${escF(c.path)}" checked>
          <strong>${escF(c.icon||"🎒")} ${escF(c.name)}</strong> <code>${escF(c.path||"(repo root)")}</code>
          ${escF(c.description||"")}${c.requiresApproval?` ⚠️ scripts: ${escF((c.scripts||[]).join(", "))}`:""}</label>`).join("")+
          `<button id="skillInstallSelected" class="primary-btn">Install selected</button>`;
        box.querySelector("#skillInstallSelected").onclick=()=>{
          const selected=[...box.querySelectorAll("[data-candidate]:checked")].map(x=>x.dataset.candidate);
          if(!selected.length){progress.innerHTML=`<p class="error-text">Pick at least one skill.</p>`;return;}
          box.innerHTML=""; runInstall({...payload,selected});};
        return;
      }
      progress.innerHTML=`<p>✅ Installed: ${escF((done?.installed||[]).map(s=>s.name).join(", "))}</p>`;
      logActivity("Skill installed from GitHub");
      setTimeout(()=>F("#skillsBtn").click(),600);
    }catch(e){ progress.innerHTML=`<p class="error-text">${escF(e.message)}</p>`; }
  };
  body.querySelector("#skillInstall").onclick=()=>{
    const source=body.querySelector("#skillSource").value.trim();
    if(!source){progress.innerHTML=`<p class="error-text">Paste a GitHub repo first.</p>`;return;}
    runInstall({source,branch:body.querySelector("#skillBranch").value.trim()||undefined,
      subfolder:body.querySelector("#skillSubfolder").value.trim()||undefined});};
  body.querySelectorAll("[data-skill-update]").forEach(b=>b.onclick=async()=>{
    progress.innerHTML=`<p class="muted">⏳ Updating…</p>`;
    try{
      await skillInstallStream(`/api/skills/${b.dataset.skillUpdate}/update`,{},(evt)=>{
        if(evt.type==="progress") progress.innerHTML=`<p class="muted">⏳ ${escF(evt.message)}</p>`;});
      progress.innerHTML=`<p>✅ Updated.</p>`; setTimeout(()=>F("#skillsBtn").click(),600);
    }catch(e){ progress.innerHTML=`<p class="error-text">${escF(e.message)}</p>`; }});
  body.querySelectorAll("[data-skill-remove]").forEach(b=>b.onclick=async()=>{
    if(!confirm("Remove this installed skill from all bots?")) return;
    await PJ(`/api/skills/${b.dataset.skillRemove}`,{method:"DELETE"});
    bots=await PJ("/api/bots"); F("#skillsBtn").click();});
  body.querySelectorAll("[data-skill]").forEach(cb=>cb.onchange=async()=>{
    const bot=bots.find(b=>b.id===cb.dataset.bot);
    const skill=list.find(s=>s.id===cb.dataset.skill);
    const skills=new Set(bot.skills||[]);
    let approvedSkillIds=[];
    if(cb.checked){
      if(skill.requiresApproval){
        const ok=confirm(`"${skill.name}" contains scripts:\n\n${(skill.scripts||[]).join("\n")}\n\n`+
          `AllBot will not run them automatically. Enable the skill for ${bot.name} anyway?`);
        if(!ok){cb.checked=false;return;}
        approvedSkillIds=[skill.id];
      }
      skills.add(cb.dataset.skill);
    } else skills.delete(cb.dataset.skill);
    try{
      const updated=await PJ(`/api/bots/${bot.id}/skills`,{method:"POST",
        body:JSON.stringify({skills:[...skills],approvedSkillIds})});
      Object.assign(bot,updated); logActivity(`Skills updated for ${bot.name}`);
    }catch(e){ cb.checked=!cb.checked; progress.innerHTML=`<p class="error-text">${escF(e.message)}</p>`; }});
};

/* backup, push, update, fallback */
F("#backupBtn").onclick = async () => {
  const [push,fb]=await Promise.all([PJ("/api/push/config"),PJ("/api/fallbacks")]);
  const body=openFeature("💾 Backup, notifications & updates",
    `<div class="inline-form wrap">
      <button id="bkExport" class="primary-btn">Export backup (no tokens)</button>
      <label class="ghost-btn">Import <input id="bkImport" type="file" accept=".json" hidden></label>
      <button id="pushEnable" class="ghost-btn">Enable push notifications</button>
      <button id="pushTest" class="ghost-btn">Test notification</button>
      <button id="updCheck" class="ghost-btn">Check updates</button></div>
     <p class="muted">Push subscriptions: ${push.subscriptions} · VAPID ${push.vapidPublicKey?"configured":"not configured (in-app only)"}</p>
     <div id="bkOut"></div><h4>Engine fallback log</h4>`+
    (fb.slice(0,10).map(f=>row(`${f.botId} · ${f.from}`,f.error)).join("")||'<p class="muted">No fallbacks yet. Set bot fallbacks in bot settings JSON/API.</p>'));
  const out=body.querySelector("#bkOut");
  body.querySelector("#bkExport").onclick=async()=>{
    const data=await PJ("/api/backup/export");
    const a=document.createElement("a");
    a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));
    a.download="allbot-backup.json"; a.click();};
  body.querySelector("#bkImport").onchange=async(e)=>{
    const data=JSON.parse(await e.target.files[0].text());
    out.innerHTML=pre(await PJ("/api/backup/import",{method:"POST",body:JSON.stringify(data)}));
    bots=await PJ("/api/bots");};
  body.querySelector("#pushTest").onclick=async()=>{
    if("Notification" in window) await Notification.requestPermission();
    out.innerHTML=pre(await PJ("/api/push/test",{method:"POST",body:"{}"})); refreshPanels();};
  body.querySelector("#pushEnable").onclick=async()=>{
    try{
      if(!("serviceWorker" in navigator)||!("PushManager" in window)) throw new Error("Push not supported in this browser");
      const reg=await navigator.serviceWorker.register("sw.js");
      await Notification.requestPermission();
      if(!push.vapidPublicKey) throw new Error("Server VAPID_PUBLIC_KEY not configured; in-app notifications still work");
      const key=Uint8Array.from(atob(push.vapidPublicKey.replace(/-/g,"+").replace(/_/g,"/")
        .padEnd(Math.ceil(push.vapidPublicKey.length/4)*4,"=")),c=>c.charCodeAt(0));
      const sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
      await PJ("/api/push/subscribe",{method:"POST",body:JSON.stringify(sub)});
      out.innerHTML=pre("Push enabled on this device.");
    }catch(e){ out.innerHTML=`<p class="error-text">${escF(e.message)}</p>`; }};
  body.querySelector("#updCheck").onclick=async()=>{
    out.textContent="Checking GitHub Releases…";
    out.innerHTML=pre(await PJ("/api/update-check"));};
};

/* onboarding */
async function maybeOnboarding(){
  try{
    const state=await PJ("/api/onboarding");
    if(state.done||localStorage.getItem("allbot-onboarded")) return;
    const body=openFeature("👋 Welcome to AllBot",
      `<p>1. Sign in the friendly way (Google / GitHub / email via Clerk, or local mode).</p>
       <p>2. Connect your AI accounts — official CLIs sign in locally on your device.</p>
       <p>3. Chat starts with <strong>Chief</strong>; Chief delegates to Research and your custom bots.</p>
       <p>4. Add a template bot or press ＋ Custom bot when ready.</p>
       <div class="inline-form wrap">
       <button id="obConnect" class="primary-btn">Connect AI accounts</button>
       <button id="obTemplate" class="ghost-btn">Pick a template</button>
       <button id="obDone" class="ghost-btn">Start chatting</button></div>`);
    const done=async()=>{localStorage.setItem("allbot-onboarded","1");
      await PJ("/api/onboarding",{method:"POST",body:JSON.stringify({done:true})}).catch(()=>{});};
    body.querySelector("#obDone").onclick=async()=>{await done();F("#featureDialog").close();};
    body.querySelector("#obConnect").onclick=async()=>{await done();F("#enginesBtn").click();};
    body.querySelector("#obTemplate").onclick=async()=>{await done();F("#templatesBtn").click();};
  }catch{}
}
if("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(()=>{});
setTimeout(maybeOnboarding,1500);

/* marketplace + team (labels via i18n.js when present) */
const TI = (key, fallback) => window.AllBotI18n?.t(key, fallback) ?? fallback;

/* marketplace: curated skills (GitHub) + built-in connectors, one-click install */
F("#marketplaceBtn").onclick = async () => {
  const body = openFeature(TI("marketplaceTitle", "🛍️ Marketplace"),
    `<p class="muted">Curated catalog. Skills install from their public GitHub repo
     (scripts inside a skill are never run automatically; enabling still asks approval).
     Connectors are marked enabled here — credentials are entered in 🔌 Connectors.</p>
     <div class="inline-form wrap">
       <input id="mktQ" placeholder="${escF(TI("searchMarketplace", "Search skills & connectors…"))}" style="flex:3">
       <select id="mktType">
         <option value="all">${escF(TI("all", "All"))}</option>
         <option value="skill">Skills</option>
         <option value="connector">Connectors</option>
       </select>
       <button id="mktSearch" class="primary-btn">🔍</button>
     </div>
     <div id="mktOut"></div><div id="mktList"><p class="muted">Loading…</p></div>`);
  const out = body.querySelector("#mktOut");
  const listBox = body.querySelector("#mktList");
  const statusOf = (e) => e.type === "skill"
    ? (e.installed ? TI("installed", "✅ Installed") : "")
    : (e.connected ? TI("connected", "✅ Connected") : e.enabled ? TI("enabled", "✅ Enabled") : "");
  async function load() {
    const q = encodeURIComponent(body.querySelector("#mktQ").value.trim());
    const type = body.querySelector("#mktType").value;
    const { items } = await PJ(`/api/marketplace?q=${q}&type=${type}`);
    listBox.innerHTML = items.length ? items.map((e) => row(
      `${e.icon || "🧩"} ${e.name}`,
      `${e.type} · ${e.category}${e.curated ? ` · ${TI("curated", "curated")}` : ""}` +
      `${e.repo ? ` · ${e.repo}${e.subfolder ? "/" + e.subfolder : ""}` : ""} — ${e.description || ""}` +
      `${statusOf(e) ? ` · ${statusOf(e)}` : ""}`,
      `${e.homepage ? `<a class="ghost-btn" href="${escF(e.homepage)}" target="_blank" rel="noopener">GitHub</a> ` : ""}` +
      `<button class="primary-btn" data-mkt-install="${e.id}">${escF(TI("install", "Install"))}</button>`
    )).join("") : `<p class="muted">No matches.</p>`;
    listBox.querySelectorAll("[data-mkt-install]").forEach((b) =>
      b.onclick = () => install(b.dataset.mktInstall, b));
  }
  async function install(id, btn, selected) {
    btn.disabled = true;
    out.innerHTML = `<p class="muted">⏳ Installing…</p>`;
    try {
      const r = await PJ(`/api/marketplace/${id}/install`,
        { method: "POST", body: JSON.stringify(selected ? { selected } : {}) });
      if (r.needsSelection) {
        out.innerHTML = `<p class="muted">${escF(r.nextStep || "")}</p>` +
          r.candidates.map((c) => `<label class="check">
            <input type="checkbox" data-mkt-candidate="${escF(c.path)}" checked>
            <strong>${escF(c.icon || "🎒")} ${escF(c.name)}</strong>
            <code>${escF(c.path || "(repo root)")}</code> ${escF(c.description || "")}
            ${c.requiresApproval ? `⚠️ scripts: ${escF((c.scripts || []).join(", "))}` : ""}</label>`).join("") +
          `<button id="mktInstallSelected" class="primary-btn">${escF(TI("install", "Install"))} selected</button>`;
        out.querySelector("#mktInstallSelected").onclick = (ev) => {
          const picked = [...out.querySelectorAll("[data-mkt-candidate]:checked")]
            .map((x) => x.dataset.mktCandidate);
          if (!picked.length) { out.innerHTML = `<p class="error-text">Pick at least one skill.</p>`; return; }
          install(id, ev.target, picked);
        };
        return;
      }
      const names = (r.installed || []).map((s) => s.name).join(", ");
      out.innerHTML = `<p>✅ ${escF(names || r.connectorId || id)} — ${escF(r.nextStep || "")}</p>` +
        (r.instructions ? `<p class="muted">${escF(r.instructions)}</p>` : "") +
        (r.type === "connector"
          ? `<button id="mktOpenConnectors" class="ghost-btn">🔌 Connectors</button>`
          : `<button id="mktOpenSkills" class="ghost-btn">🎒 Skills</button>`);
      const oc = out.querySelector("#mktOpenConnectors");
      if (oc) oc.onclick = () => F("#connectorsBtn").click();
      const os = out.querySelector("#mktOpenSkills");
      if (os) os.onclick = () => F("#skillsBtn").click();
      logActivity(`Marketplace: installed ${names || r.connectorId || id}`);
      await load();
    } catch (e) {
      out.innerHTML = `<p class="error-text">${escF(e.message)}</p>`;
    } finally { btn.disabled = false; }
  }
  body.querySelector("#mktSearch").onclick = load;
  body.querySelector("#mktQ").addEventListener("keydown", (e) => { if (e.key === "Enter") load(); });
  body.querySelector("#mktType").onchange = load;
  await load();
};

/* team: members, invites (token shown once), roles, bot visibility */
async function openTeam(prefillToken = "") {
  const [team, botList] = await Promise.all([PJ("/api/team"), PJ("/api/bots").catch(() => [])]);
  const manager = team.role === "owner" || team.role === "admin";
  const roleOptions = (sel) => team.roles.map((r) =>
    `<option value="${r}" ${r === sel ? "selected" : ""}>${r}</option>`).join("");
  const body = openFeature(TI("teamTitle", "👥 Team"),
    `<p class="muted">Your role: <strong>${escF(team.role)}</strong>${team.email ? ` · ${escF(team.email)}` : " · local mode (owner)"}.
     Owner/admin manage the team and private bots; members chat with shared bots; viewers are read-only.</p>
     <h4>${escF(TI("members", "Members"))}</h4>` +
    (team.members.length ? team.members.map((m) => row(m.email, `${m.role} · joined ${new Date(m.joinedAt).toLocaleDateString()}`,
      manager ? `<select data-member-role="${m.id}">${roleOptions(m.role)}</select>
        <button class="ghost-btn" data-member-remove="${m.id}">Remove</button>` : "")).join("")
      : `<p class="muted">No members yet — invite someone below.</p>`) +
    (manager ? `<h4>${escF(TI("invite", "Invite"))}</h4>
     <div class="inline-form wrap">
       <input id="teamInviteEmail" type="email" placeholder="teammate@example.com" style="flex:2">
       <select id="teamInviteRole">${roleOptions("member")}</select>
       <button id="teamInviteBtn" class="primary-btn">${escF(TI("invite", "Invite"))}</button>
     </div>
     <div id="teamInviteOut"></div>
     <h4>${escF(TI("pendingInvites", "Pending invites"))}</h4>` +
      (team.invites.length ? team.invites.map((i) => row(i.email,
        `${i.role} · expires ${new Date(i.expiresAt).toLocaleDateString()}`,
        `<button class="ghost-btn" data-invite-revoke="${i.id}">Revoke</button>`)).join("")
        : `<p class="muted">None.</p>`) : "") +
    `<h4>${escF(TI("acceptInvite", "Accept invite"))}</h4>
     <div class="inline-form wrap">
       <input id="teamAcceptToken" placeholder="Invite token" style="flex:2" value="${escF(prefillToken)}">
       <button id="teamAcceptBtn" class="primary-btn">${escF(TI("acceptInvite", "Accept invite"))}</button>
     </div>
     <div id="teamAcceptOut"></div>` +
    (manager ? `<h4>${escF(TI("botVisibility", "Bot visibility"))}</h4>` +
      botList.map((b) => row(`${b.emoji || "🤖"} ${b.name}`, b.visibility || "shared",
        `<select data-bot-visibility="${b.id}">
           <option value="shared" ${(b.visibility || "shared") === "shared" ? "selected" : ""}>shared</option>
           <option value="private" ${b.visibility === "private" ? "selected" : ""}>private</option>
         </select>`)).join("") : ""));
  const fail = (box) => (e) => { box.innerHTML = `<p class="error-text">${escF(e.message)}</p>`; };
  body.querySelectorAll("[data-member-role]").forEach((sel) => sel.onchange = async () => {
    try {
      await PJ(`/api/team/members/${sel.dataset.memberRole}`,
        { method: "PATCH", body: JSON.stringify({ role: sel.value }) });
      openTeam();
    } catch (e) { alert(e.message); openTeam(); }
  });
  body.querySelectorAll("[data-member-remove]").forEach((b) => b.onclick = async () => {
    if (!confirm("Remove this member?")) return;
    try { await PJ(`/api/team/members/${b.dataset.memberRemove}`, { method: "DELETE" }); openTeam(); }
    catch (e) { alert(e.message); }
  });
  body.querySelectorAll("[data-invite-revoke]").forEach((b) => b.onclick = async () => {
    try { await PJ(`/api/team/invites/${b.dataset.inviteRevoke}`, { method: "DELETE" }); openTeam(); }
    catch (e) { alert(e.message); }
  });
  const inviteBtn = body.querySelector("#teamInviteBtn");
  if (inviteBtn) inviteBtn.onclick = async () => {
    const out = body.querySelector("#teamInviteOut");
    try {
      const r = await PJ("/api/team/invites", { method: "POST", body: JSON.stringify({
        email: body.querySelector("#teamInviteEmail").value.trim(),
        role: body.querySelector("#teamInviteRole").value }) });
      const link = location.origin + r.acceptPath;
      out.innerHTML = `<p>✅ Invite for <strong>${escF(r.invite.email)}</strong> (${escF(r.invite.role)}).
        Share this link — shown only once, expires in 7 days. They must sign in with that email:</p>
        <div class="inline-form"><input readonly value="${escF(link)}" style="flex:3">
        <button id="teamInviteCopy" class="ghost-btn">Copy</button></div>
        <p class="muted">${escF(r.note || "")}</p>`;
      out.querySelector("#teamInviteCopy").onclick = () =>
        navigator.clipboard?.writeText(link);
      logActivity(`Team invite created for ${r.invite.email}`);
    } catch (e) { fail(out)(e); }
  };
  body.querySelector("#teamAcceptBtn").onclick = async () => {
    const out = body.querySelector("#teamAcceptOut");
    try {
      const r = await PJ("/api/team/accept", { method: "POST", body: JSON.stringify({
        token: body.querySelector("#teamAcceptToken").value.trim() }) });
      out.innerHTML = `<p>✅ Joined as <strong>${escF(r.role)}</strong>. Reloading bots…</p>`;
      bots = await PJ("/api/bots").catch(() => bots);
      history.replaceState(null, "", location.pathname);
      setTimeout(() => openTeam(), 600);
    } catch (e) { fail(out)(e); }
  };
  body.querySelectorAll("[data-bot-visibility]").forEach((sel) => sel.onchange = async () => {
    const bot = botList.find((b) => b.id === sel.dataset.botVisibility);
    try {
      await PJ(`/api/bots/${bot.id}`, { method: "PATCH",
        body: JSON.stringify({ ...bot, visibility: sel.value }) });
      bots = await PJ("/api/bots");
      logActivity(`${bot.name} is now ${sel.value}`);
      openTeam();
    } catch (e) { alert(e.message); openTeam(); }
  });
}
F("#teamBtn").onclick = () => openTeam().catch((e) => alert(e.message));
/* Invite link (/?invite=TOKEN): open Team with the token prefilled. */
const inviteParam = new URLSearchParams(location.search).get("invite");
if (inviteParam) setTimeout(() => openTeam(inviteParam).catch(() => {}), 800);
