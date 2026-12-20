/* MCP management: add once in AllBot, sync to every supported engine. */
async function openMcp() {
  const st = await PJ("/api/mcp");
  const supported = Object.fromEntries(st.engines.map((e) => [e.engine, e.supported]));
  const serverRow = (s) => `<div class="feature-row"><div>
      <strong>${escF(s.name)}</strong> <small>${s.transport}${s.transport === "stdio"
        ? ` · <code>${escF(s.command)} ${escF((s.args || []).join(" "))}</code>`
        : ` · ${escF(s.url)}`}${s.envKeys?.length ? ` · env: ${escF(s.envKeys.join(", "))}` : ""}${s.headerKeys?.length ? ` · headers: ${escF(s.headerKeys.join(", "))}` : ""}</small>
      <small>${s.enabled ? "✅ Enabled" : "Disabled"}${s.transport === "stdio" ? (s.approvedRun ? " · run approved" : " · run not approved") : ""}${s.lastTest ? ` · last test ${s.lastTest.ok ? "✅" : "❌"} ${escF(s.lastTest.at.slice(0, 16).replace("T", " "))}${s.lastTest.tools?.length ? ` · tools: ${escF(s.lastTest.tools.join(", "))}` : ""}${s.lastTest.error ? ` · ${escF(s.lastTest.error)}` : ""}` : ""}</small>
      <small>${st.bots.map((b) => `<label class="check" style="display:inline-flex;margin-right:8px">
        <input type="checkbox" data-mcp-bot="${b.id}" data-mcp-server="${s.id}" ${b.mcpServers.includes(s.id) ? "checked" : ""}>
        ${escF(b.name)} (${escF(b.engine)}${supported[b.engine] ? "" : " ⚠️ no MCP sync"})</label>`).join("")}</small>
    </div><div>
      <button class="ghost-btn" data-mcp-toggle="${s.id}">${s.enabled ? "Disable" : "Enable"}</button>
      <button class="primary-btn" data-mcp-test="${s.id}">Test</button>
      <button class="ghost-btn" data-mcp-del="${s.id}">Delete</button>
    </div></div><div id="mcp-out-${s.id}"></div>`;
  const body = openFeature("🧩 MCP servers",
    `<p class="muted">Add an MCP server once; AllBot syncs it into the official
     config of each bot's engine (Claude Code, Codex, Gemini, Antigravity, Copilot,
     Cursor, OpenCode, Qwen, Kimi, Cline, Kiro, Amp, Crush). Your other config is
     preserved and backed up before every write. Secrets stay on this device.
     Local (stdio) servers never run without your approval — catalog and imported
     servers start disabled.</p>
     <h4>Your servers</h4>
     ${st.servers.length ? st.servers.map(serverRow).join("") : '<p class="muted">None yet — add from the catalog, manually, or import JSON.</p>'}
     <div class="dialog-row"><button class="primary-btn" id="mcpSync">↻ Sync to engines</button>
     <span id="mcpSyncOut" class="muted">${st.lastSync ? `Last sync ${escF(st.lastSync.at.slice(0, 16).replace("T", " "))}` : ""}</span></div>
     <h4>Catalog</h4>
     ${st.catalog.map((c) => `<div class="feature-row"><div><strong>${escF(c.name)}</strong>
       <small>${escF(c.help)}</small></div>
       <button class="ghost-btn" data-mcp-catalog="${c.id}" ${st.servers.some((s) => s.id === c.id) ? "disabled" : ""}>＋ Add</button></div>`).join("")}
     <h4>Add manually</h4>
     <div class="inline-form wrap">
       <input id="mcpName" placeholder="Name (e.g. my-tools)">
       <select id="mcpTransport"><option value="stdio">stdio (local command)</option>
       <option value="http">HTTP</option><option value="sse">SSE</option></select>
       <input id="mcpCommand" placeholder="Command (npx)" style="flex:2">
       <input id="mcpArgs" placeholder="Args, space separated" style="flex:3">
       <input id="mcpUrl" placeholder="URL https://…/mcp" style="flex:3">
       <textarea id="mcpEnv" rows="2" placeholder='Env / headers JSON, e.g. {"API_KEY":"…"}' style="flex:3"></textarea>
       <button class="primary-btn" id="mcpAdd">Add (disabled)</button>
     </div>
     <h4>Import standard config</h4>
     <div class="inline-form wrap">
       <textarea id="mcpImport" rows="4" style="flex:4" placeholder='{"mcpServers":{"fetch":{"command":"uvx","args":["mcp-server-fetch"]}}}'></textarea>
       <button class="primary-btn" id="mcpImportBtn">Import (disabled)</button>
     </div>
     <h4>Engine support</h4>
     <p class="muted">${st.engines.map((e) => `${e.supported ? "✅" : "⚠️"} ${escF(e.name)}`).join(" · ")}</p>
     <p class="muted">⚠️ engines have no MCP config AllBot can write; selections for their bots are kept in AllBot only.</p>`);
  const rerun = () => openMcp().catch((e) => alert(e.message));
  body.querySelectorAll("[data-mcp-catalog]").forEach((b) => b.onclick = async () => {
    await PJ(`/api/mcp/catalog/${b.dataset.mcpCatalog}`, { method: "POST", body: "{}" }); rerun(); });
  body.querySelector("#mcpAdd").onclick = async () => {
    try {
      const transport = body.querySelector("#mcpTransport").value;
      let extra = {}; const raw = body.querySelector("#mcpEnv").value.trim();
      if (raw) extra = JSON.parse(raw);
      await PJ("/api/mcp", { method: "POST", body: JSON.stringify({
        name: body.querySelector("#mcpName").value, transport,
        command: body.querySelector("#mcpCommand").value,
        args: body.querySelector("#mcpArgs").value.split(/\s+/).filter(Boolean),
        url: body.querySelector("#mcpUrl").value,
        ...(transport === "stdio" ? { env: extra } : { headers: extra }) }) });
      rerun();
    } catch (e) { alert(e.message); }
  };
  body.querySelector("#mcpImportBtn").onclick = async () => {
    try {
      const r = await PJ("/api/mcp/import", { method: "POST",
        body: JSON.stringify({ json: body.querySelector("#mcpImport").value }) });
      alert(`Imported (disabled): ${r.added.join(", ") || "none"}${r.skipped.length ? ` · skipped existing: ${r.skipped.join(", ")}` : ""}`);
      rerun();
    } catch (e) { alert(e.message); }
  };
  body.querySelector("#mcpSync").onclick = async () => {
    const out = body.querySelector("#mcpSyncOut");
    try {
      const r = await PJ("/api/mcp/sync", { method: "POST", body: "{}" });
      out.textContent = r.sync.results.map((x) => x.error ? `${x.engine}: ❌ ${x.error}`
        : `${x.engine}: ${x.supported ? "✅" : "⚠️"} ${(x.servers || []).join(", ") || "none"}`).join(" · ") || "Nothing to sync";
      logActivity("MCP synced to engines");
    } catch (e) { out.textContent = e.message; }
  };
  body.querySelectorAll("[data-mcp-toggle]").forEach((b) => b.onclick = async () => {
    const s = st.servers.find((x) => x.id === b.dataset.mcpToggle);
    const payload = { enabled: !s.enabled };
    if (payload.enabled && s.transport === "stdio" && !s.approvedRun) {
      if (!confirm(`Approve running this local MCP command on your device?\n\n${s.command} ${(s.args || []).join(" ")}`)) return;
      payload.approved = true;
    }
    await PJ(`/api/mcp/${s.id}`, { method: "PATCH", body: JSON.stringify(payload) }); rerun();
  });
  body.querySelectorAll("[data-mcp-test]").forEach((b) => b.onclick = async () => {
    const s = st.servers.find((x) => x.id === b.dataset.mcpTest);
    const out = body.querySelector(`#mcp-out-${s.id}`); out.textContent = "Testing…";
    const payload = {};
    if (s.transport === "stdio" && !s.approvedRun) {
      if (!confirm(`Approve running this local MCP command to test it?\n\n${s.command} ${(s.args || []).join(" ")}`)) { out.textContent = ""; return; }
      payload.approved = true;
    }
    try {
      const r = await PJ(`/api/mcp/${s.id}/test`, { method: "POST", body: JSON.stringify(payload) });
      out.innerHTML = pre(r.test.ok
        ? { server: r.test.serverInfo, tools: r.test.tools.map((t) => t.name),
            resources: r.test.resources.map((x) => x.uri), prompts: r.test.prompts.map((p) => p.name) }
        : `❌ ${r.test.error}`);
    } catch (e) { out.innerHTML = `<p class="error-text">${escF(e.message)}</p>`; }
  });
  body.querySelectorAll("[data-mcp-del]").forEach((b) => b.onclick = async () => {
    if (!confirm("Delete this MCP server and remove it from engine configs?")) return;
    await PJ(`/api/mcp/${b.dataset.mcpDel}`, { method: "DELETE" }); rerun();
  });
  body.querySelectorAll("[data-mcp-bot]").forEach((cb) => cb.onchange = async () => {
    const bot = st.bots.find((x) => x.id === cb.dataset.mcpBot);
    const next = cb.checked ? [...new Set([...bot.mcpServers, cb.dataset.mcpServer])]
      : bot.mcpServers.filter((x) => x !== cb.dataset.mcpServer);
    const r = await PJ(`/api/bots/${bot.id}/mcp`, { method: "POST",
      body: JSON.stringify({ mcpServers: next }) });
    if (r.sync?.error) alert(r.sync.error);
    rerun();
  });
}
F("#mcpBtn").onclick = () => openMcp().catch((e) => alert(e.message));
