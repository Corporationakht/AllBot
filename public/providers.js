/* Custom third-party providers (OpenAI-compatible). */
async function openProviders() {
  const st = await PJ("/api/providers");
  const modelOptions = (p, selected) =>
    [...new Set([selected, p.defaultModel, ...(p.models || [])].filter(Boolean))]
      .map((m) => `<option value="${escF(m)}" ${m === selected ? "selected" : ""}>${escF(m)}</option>`).join("");
  const row = (p) => `<div class="feature-row"><div>
      <strong>${escF(p.name)}</strong> <small>${escF(p.baseUrl)} · ${p.hasApiKey ? `key ${escF(p.apiKeyHint)}` : "no key"}${p.headerKeys.length ? ` · headers: ${escF(p.headerKeys.join(", "))}` : ""}</small>
      <small>${p.enabled ? "✅ Enabled" : "Disabled"}${p.lastTest ? ` · last test ${p.lastTest.ok ? "✅" : "❌"} ${escF(p.lastTest.at.slice(0, 16).replace("T", " "))}${p.lastTest.error ? ` · ${escF(p.lastTest.error)}` : ""}` : ""}${p.models?.length ? ` · ${p.models.length} models` : ""}</small>
      <small>Default model: <select data-prov-model="${p.id}">${modelOptions(p, p.defaultModel) || '<option value="">(test to load models)</option>'}</select></small>
      <small>${st.bots.map((b) => `<label class="check" style="display:inline-flex;margin-right:8px">
        <input type="radio" name="prov-bot-${b.id}" data-prov-bot="${b.id}" value="${p.id}" ${b.providerId === p.id ? "checked" : ""}>
        ${escF(b.name)}</label>`).join("")}
        <label class="check" style="display:inline-flex"><input type="checkbox" data-prov-fallback="${p.id}"
          ${st.bots.some((b) => b.fallbackProviders.includes(p.id)) ? "checked" : ""}> fallback for all bots</label></small>
    </div><div>
      <button class="primary-btn" data-prov-test="${p.id}">Test + models</button>
      <button class="ghost-btn" data-prov-toggle="${p.id}">${p.enabled ? "Disable" : "Enable"}</button>
      <button class="ghost-btn" data-prov-edit="${p.id}">Edit</button>
      <button class="ghost-btn" data-prov-del="${p.id}">Delete</button>
    </div></div><div id="prov-out-${p.id}"></div>`;
  const body = openFeature("🔀 Custom providers",
    `<p class="muted">Any OpenAI-compatible endpoint — OpenRouter, 9router, FreeLLM,
     Ollama, LM Studio, your own gateway. API keys stay on this device/server,
     are shown masked, and never join backup export. Pick a provider per bot;
     Chief delegation and fallbacks can use them too. Bots without a provider
     keep using their official CLI engine.</p>
     <h4>Your providers</h4>
     ${st.providers.length ? st.providers.map(row).join("") : '<p class="muted">None yet — add one below.</p>'}
     <p class="muted">Bot assignment: ${st.bots.map((b) =>
       `${escF(b.name)} → ${b.providerId ? escF(b.providerId) + (b.providerModel ? " / " + escF(b.providerModel) : "") : escF(b.engine) + " (CLI)"}`).join(" · ")}
       <button class="ghost-btn" id="provClearBots">Reset bots to CLI</button></p>
     <h4>Add provider</h4>
     <div class="inline-form wrap">
       <select id="provPreset">${st.presets.map((p) =>
         `<option value="${p.id}">${escF(p.name)}</option>`).join("")}</select>
       <input id="provName" placeholder="Name">
       <input id="provBase" placeholder="Base URL https://…/v1" style="flex:3">
       <input id="provKey" type="password" placeholder="API key (blank = none)" style="flex:2">
       <input id="provModel" placeholder="Default model (optional)" style="flex:2">
       <textarea id="provHeaders" rows="2" placeholder='Extra headers JSON, e.g. {"HTTP-Referer":"https://…"}' style="flex:3"></textarea>
       <button class="primary-btn" id="provAdd">Add provider</button>
       <span id="provHelp" class="muted"></span>
     </div>`);
  const rerun = () => openProviders().catch((e) => alert(e.message));
  const presetSel = body.querySelector("#provPreset");
  const applyPreset = () => {
    const p = st.presets.find((x) => x.id === presetSel.value);
    body.querySelector("#provName").value = p.id === "custom" ? "" : p.name;
    body.querySelector("#provBase").value = p.baseUrl;
    body.querySelector("#provHelp").textContent = p.help;
  };
  presetSel.onchange = applyPreset; applyPreset();
  body.querySelector("#provAdd").onclick = async () => {
    try {
      const raw = body.querySelector("#provHeaders").value.trim();
      await PJ("/api/providers", { method: "POST", body: JSON.stringify({
        name: body.querySelector("#provName").value,
        baseUrl: body.querySelector("#provBase").value,
        apiKey: body.querySelector("#provKey").value,
        defaultModel: body.querySelector("#provModel").value,
        headers: raw ? JSON.parse(raw) : {} }) });
      rerun();
    } catch (e) { alert(e.message); }
  };
  body.querySelector("#provClearBots").onclick = async () => {
    for (const b of st.bots) if (b.providerId)
      await PJ(`/api/bots/${b.id}/provider`, { method: "POST", body: JSON.stringify({ providerId: "" }) });
    rerun();
  };
  body.querySelectorAll("[data-prov-test]").forEach((b) => b.onclick = async () => {
    const out = body.querySelector(`#prov-out-${b.dataset.provTest}`); out.textContent = "Testing…";
    const r = await PJ(`/api/providers/${b.dataset.provTest}/test`, { method: "POST", body: "{}" });
    out.innerHTML = pre(r.test.ok
      ? `✅ Connected. ${r.test.models.length} models${r.test.note ? " · " + r.test.note : ""}: ${r.test.models.slice(0, 20).join(", ")}`
      : `❌ ${r.test.error}`);
    if (r.test.ok) setTimeout(rerun, 1200);
  });
  body.querySelectorAll("[data-prov-toggle]").forEach((b) => b.onclick = async () => {
    const p = st.providers.find((x) => x.id === b.dataset.provToggle);
    await PJ(`/api/providers/${p.id}`, { method: "PATCH", body: JSON.stringify({ enabled: !p.enabled }) }); rerun();
  });
  body.querySelectorAll("[data-prov-model]").forEach((sel) => sel.onchange = async () => {
    await PJ(`/api/providers/${sel.dataset.provModel}`, { method: "PATCH",
      body: JSON.stringify({ defaultModel: sel.value }) });
    logActivity(`Provider default model: ${sel.value}`);
  });
  body.querySelectorAll("[data-prov-edit]").forEach((b) => b.onclick = async () => {
    const p = st.providers.find((x) => x.id === b.dataset.provEdit);
    const baseUrl = prompt("Base URL:", p.baseUrl); if (baseUrl === null) return;
    const apiKey = prompt(`API key (blank keeps ${p.apiKeyHint || "none"}):`, "");
    const defaultModel = prompt("Default model:", p.defaultModel || "");
    await PJ(`/api/providers/${p.id}`, { method: "PATCH", body: JSON.stringify({
      baseUrl, ...(apiKey ? { apiKey } : {}), defaultModel: defaultModel ?? p.defaultModel }) });
    rerun();
  });
  body.querySelectorAll("[data-prov-del]").forEach((b) => b.onclick = async () => {
    if (!confirm("Delete this provider? Bots using it return to their CLI engine.")) return;
    await PJ(`/api/providers/${b.dataset.provDel}`, { method: "DELETE" }); rerun();
  });
  body.querySelectorAll("[data-prov-bot]").forEach((radio) => radio.onchange = async () => {
    const p = st.providers.find((x) => x.id === radio.value);
    await PJ(`/api/bots/${radio.dataset.provBot}/provider`, { method: "POST",
      body: JSON.stringify({ providerId: p.id, providerModel: p.defaultModel || "" }) });
    rerun();
  });
  body.querySelectorAll("[data-prov-fallback]").forEach((cb) => cb.onchange = async () => {
    for (const b of st.bots) {
      const next = cb.checked
        ? [...new Set([...b.fallbackProviders, cb.dataset.provFallback])]
        : b.fallbackProviders.filter((x) => x !== cb.dataset.provFallback);
      await PJ(`/api/bots/${b.id}/provider`, { method: "POST",
        body: JSON.stringify({ providerId: b.providerId, fallbackProviders: next }) });
    }
    rerun();
  });
}
F("#providersBtn").onclick = () => openProviders().catch((e) => alert(e.message));
