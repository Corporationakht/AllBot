/* AllBot extras (features 4-7, 9): live voice, screen share, E2EE sync,
   public API + webhooks, local analytics. Loaded LAZILY on first use
   (see loader in app.js) so the initial page stays light.
   Uses F/escF/j/openFeature/row from features.js and api/current from app.js. */
(function () {
  "use strict";
  const L = window.AllBotExtrasLib;
  const status = (body, msg) => { const el = body.querySelector(".extras-status"); if (el) el.textContent = msg; };

  /* ================= 4. Live voice ================= */
  const voice = { on: false, rec: null, queue: [], speaking: "", buffer: "", paused: false };
  function speakNext() {
    if (voice.paused || speechSynthesis.speaking || !voice.queue.length) return;
    const text = voice.queue.shift();
    voice.speaking = text;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = navigator.language || "id-ID";
    u.onend = u.onerror = () => { voice.speaking = ""; speakNext(); };
    speechSynthesis.speak(u);
  }
  function queueSpeech(chunk, flush = false) {
    voice.buffer += chunk;
    const [sentences, rest] = L.splitSentences(voice.buffer);
    voice.buffer = flush ? "" : rest;
    const all = flush && rest.trim() ? [...sentences, rest.trim()] : sentences;
    for (const s of all) { const t = L.speakable(s); if (t) voice.queue.push(t); }
    speakNext();
  }
  function stopSpeaking() { // barge-in / stop button
    voice.queue = []; voice.buffer = ""; voice.speaking = "";
    speechSynthesis?.cancel();
  }
  function sendVoiceText(text, body) {
    const input = F("#input");
    if (window.__allbotBusy?.()) { status(body, "Bot is still replying — your words are in the box, send when ready."); }
    input.value = text;
    F("#composer").requestSubmit();
  }
  F("#liveVoiceBtn").onclick = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const hasTts = "speechSynthesis" in window;
    const body = openFeature("🎙️ Live voice",
      `<p class="muted">Talk hands-free: your speech is sent to the current bot,
       and its reply is spoken sentence-by-sentence as it streams.
       <strong>Barge-in:</strong> just start talking to interrupt the bot
       (headphones recommended so it doesn't hear itself).</p>
       ${!SR ? `<p class="error-text">⚠️ Speech recognition is not supported in this browser
         (try Chrome/Edge). Fallback: type in the chat box, or use 🎤 dictation where available.</p>` : ""}
       ${!hasTts ? `<p class="error-text">⚠️ Text-to-speech is not supported in this browser.
         Fallback: replies still appear as text in the chat.</p>` : ""}
       <p class="extras-status" role="status" aria-live="polite">${voice.on ? "Listening…" : "Off."}</p>
       <p class="muted" id="voiceInterim" aria-live="off"></p>
       <div class="inline-form">
         <button id="voiceToggle" class="primary-btn" ${!SR ? "disabled" : ""}>${voice.on ? "⏹ Stop live voice" : "▶ Start live voice"}</button>
         <button id="voicePause" class="ghost-btn" ${!hasTts ? "disabled" : ""}>⏸ Pause speech</button>
         <button id="voiceInterrupt" class="ghost-btn" ${!hasTts ? "disabled" : ""}>✋ Interrupt bot</button>
       </div>`);
    const interim = body.querySelector("#voiceInterim");
    const toggle = body.querySelector("#voiceToggle");
    body.querySelector("#voiceInterrupt").onclick = () => { stopSpeaking(); status(body, "Interrupted. Listening…"); };
    body.querySelector("#voicePause").onclick = (e) => {
      voice.paused = !voice.paused;
      if (voice.paused) speechSynthesis.pause();
      else { speechSynthesis.resume(); speakNext(); }
      e.target.textContent = voice.paused ? "▶ Resume speech" : "⏸ Pause speech";
    };
    const startRec = () => {
      const rec = new SR();
      rec.lang = navigator.language || "id-ID";
      rec.continuous = true;
      rec.interimResults = true;
      rec.onresult = (e) => {
        let interimText = "", finalText = "";
        for (const r of e.results) {
          if (r.isFinal) finalText += r[0].transcript;
          else interimText += r[0].transcript;
        }
        interim.textContent = interimText ? `…${interimText}` : "";
        // Barge-in: user talks over the bot -> stop TTS immediately.
        if (voice.speaking && L.isBargeIn(interimText || finalText, voice.speaking)) {
          stopSpeaking(); status(body, "Barge-in — bot stopped, listening to you.");
        }
        if (finalText.trim()) { interim.textContent = ""; sendVoiceText(finalText.trim(), body); }
      };
      rec.onerror = (e) => {
        if (e.error === "not-allowed") {
          status(body, "Microphone blocked. Allow mic access in the browser, or type instead (fallback).");
          voice.on = false; toggle.textContent = "▶ Start live voice";
        }
      };
      rec.onend = () => { if (voice.on) { try { rec.start(); } catch {} } }; // Chrome auto-stops
      voice.rec = rec;
      rec.start();
    };
    toggle.onclick = () => {
      voice.on = !voice.on;
      toggle.textContent = voice.on ? "⏹ Stop live voice" : "▶ Start live voice";
      if (voice.on) {
        // Streamed TTS hooks called from app.js chat handler.
        window.__onBotChunk = (t) => queueSpeech(t);
        window.__onBotDone = (t) => queueSpeech("", true);
        status(body, "Listening… speak now.");
        try { startRec(); } catch { status(body, "Could not start microphone. Type instead (fallback)."); voice.on = false; }
      } else {
        window.__onBotChunk = window.__onBotDone = undefined;
        voice.rec?.stop(); stopSpeaking();
        status(body, "Off.");
      }
    };
  };

  /* ================= 5. Screen share ================= */
  const screen = { stream: null, autoTimer: null };
  const auditScreen = (action, detail = "") =>
    j("/api/screen/audit", { method: "POST",
      body: JSON.stringify({ action, botId: current?.id || "chief", detail }) }).catch(() => {});
  async function captureFrame(sendToBot, body) {
    const video = body?.querySelector("#screenPreview") || document.querySelector("#screenPreview");
    if (!screen.stream || !video?.videoWidth) throw new Error("Start sharing first.");
    const scale = Math.min(1, 1280 / video.videoWidth);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((r) => canvas.toBlob(r, "image/jpeg", 0.8));
    const buf = new Uint8Array(await blob.arrayBuffer());
    let bin = "";
    for (let i = 0; i < buf.length; i += 32768) bin += String.fromCharCode(...buf.subarray(i, i + 32768));
    const name = `screen-${new Date().toISOString().replace(/[:.]/g, "-")}.jpg`;
    const up = await j(`/api/bots/${current?.id || "chief"}/files`, { method: "POST",
      body: JSON.stringify({ name, dataBase64: btoa(bin) }) });
    window.__attachments = [...(window.__attachments || []), up.name];
    await auditScreen(sendToBot ? "capture" : "auto-frame", name);
    if (sendToBot) {
      F("#input").value = "Ini tangkapan layar saya. Lihat dan bantu saya dari gambar ini.";
      F("#featureDialog").close();
      F("#composer").requestSubmit();
    }
    return up.name;
  }
  function stopShare(body) {
    screen.stream?.getTracks().forEach((t) => t.stop());
    screen.stream = null;
    clearInterval(screen.autoTimer); screen.autoTimer = null;
    auditScreen("share-stop");
    if (body) status(body, "Sharing stopped.");
  }
  function openScreen() {
    const supported = !!navigator.mediaDevices?.getDisplayMedia;
    const body = openFeature("🖥️ Share screen with bot",
      `<p class="muted">Share a screen/window/tab and send a frame to the current bot.
       Nothing is captured until you press capture, and every share/capture/stop
       is written to the audit log. Chief can also <em>request</em> a screenshot
       in chat — you always approve first.</p>
       ${!supported ? `<p class="error-text">⚠️ Screen sharing (getDisplayMedia) is not supported
         in this browser. Fallback: take a screenshot yourself and attach it with 📎.</p>` : ""}
       <video id="screenPreview" autoplay muted playsinline
         style="width:100%;max-height:300px;background:#000;border-radius:12px" aria-label="Screen share preview"></video>
       <label class="check"><input type="checkbox" id="screenConsent">
         I understand frames I capture are uploaded to my AllBot server and shown to the bot.</label>
       <label class="check"><input type="checkbox" id="screenAuto">
         Auto-frame every 15s to bot workspace (upload only, no chat message)</label>
       <p class="extras-status" role="status" aria-live="polite">${screen.stream ? "Sharing…" : "Not sharing."}</p>
       <div class="inline-form">
         <button id="screenStart" class="primary-btn" ${!supported ? "disabled" : ""}>▶ Start sharing</button>
         <button id="screenCapture" class="ghost-btn">📸 Capture &amp; send to bot</button>
         <button id="screenAttach" class="ghost-btn">📎 Capture &amp; attach only</button>
         <button id="screenStop" class="ghost-btn">⏹ Stop</button>
       </div>`);
    const video = body.querySelector("#screenPreview");
    if (screen.stream) video.srcObject = screen.stream;
    body.querySelector("#screenStart").onclick = async () => {
      if (!body.querySelector("#screenConsent").checked) {
        status(body, "Tick the consent box first."); return;
      }
      try {
        screen.stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
        video.srcObject = screen.stream;
        await auditScreen("share-start");
        status(body, "Sharing… press Capture when ready.");
        screen.stream.getVideoTracks()[0].addEventListener("ended", () => stopShare(body));
        clearInterval(screen.autoTimer);
        if (body.querySelector("#screenAuto").checked) {
          screen.autoTimer = setInterval(() =>
            captureFrame(false, body).catch(() => stopShare(body)), 15000);
        }
      } catch { status(body, "Sharing cancelled or blocked by the browser."); }
    };
    body.querySelector("#screenCapture").onclick = async () => {
      try { status(body, `Sent ${await captureFrame(true, body)}`); }
      catch (e) { status(body, e.message); }
    };
    body.querySelector("#screenAttach").onclick = async () => {
      try { status(body, `Attached ${await captureFrame(false, body)} — it goes with your next message.`); }
      catch (e) { status(body, e.message); }
    };
    body.querySelector("#screenStop").onclick = () => stopShare(body);
    return body;
  }
  F("#screenBtn").onclick = openScreen;
  // Chief screenshot requests: marker in a bot reply -> consent prompt.
  const seenMarkers = new WeakSet();
  new MutationObserver((mutations) => {
    for (const mu of mutations) for (const node of mu.addedNodes) {
      if (node.nodeType !== 1 || seenMarkers.has(node)) continue;
      if (!node.textContent?.includes("[[ALLBOT_SCREENSHOT]]")) continue;
      seenMarkers.add(node);
      node.querySelectorAll(".msg").forEach((el) =>
        { el.textContent = el.textContent.replaceAll("[[ALLBOT_SCREENSHOT]]", "📸 (screenshot requested)"); });
      const body = openFeature("📸 Chief requests a screenshot",
        `<p>Chief asked to see your screen. Nothing has been captured.</p>
         <p class="extras-status" role="status" aria-live="polite"></p>
         <div class="inline-form">
           <button id="shotApprove" class="primary-btn">Approve &amp; share</button>
           <button id="shotDeny" class="ghost-btn">Deny</button></div>`);
      body.querySelector("#shotApprove").onclick = async () => {
        await auditScreen("request-approved");
        openScreen();
      };
      body.querySelector("#shotDeny").onclick = async () => {
        await auditScreen("request-denied");
        F("#featureDialog").close();
        logActivity("Screenshot request denied");
      };
    }
  }).observe(F("#messages"), { childList: true });

  /* ================= 6. E2EE sync ================= */
  F("#e2eeBtn").onclick = async () => {
    const { blob } = await j("/api/e2ee/blob").catch(() => ({ blob: null }));
    const body = openFeature("🔐 Encrypted sync (E2EE)",
      `<p class="muted">Your backup (bots, chats, memory, schedules) is encrypted
       <strong>in this browser</strong> with your passphrase
       (PBKDF2-SHA256, 310k rounds → AES-GCM-256). The server stores
       <strong>ciphertext only</strong> and never sees the passphrase.
       Honest limit: live chat on the server stays readable there (bots need it);
       this protects the sync/backup copy. <strong>Forgotten passphrase = unrecoverable.</strong></p>
       <p class="muted">${blob ? `Encrypted blob on server, updated ${new Date(blob.updatedAt).toLocaleString()}.`
         : "No encrypted blob on the server yet."}</p>
       <label>Passphrase (min 8 chars, never sent anywhere)
         <input id="e2eePass" type="password" autocomplete="current-password"
           style="display:block;width:100%;padding:9px 11px;border-radius:10px;border:1px solid var(--line);background:var(--panel);color:inherit"></label>
       <p class="extras-status" role="status" aria-live="polite"></p>
       <div class="inline-form">
         <button id="e2eeLockUpload" class="primary-btn">🔒 Encrypt &amp; upload</button>
         <button id="e2eeRestore" class="ghost-btn">🔓 Restore from server</button>
         <button id="e2eeLockSession" class="ghost-btn">Lock session</button>
         <button id="e2eeDelete" class="ghost-btn">Delete blob</button>
       </div>`);
    const pass = () => body.querySelector("#e2eePass").value;
    body.querySelector("#e2eeLockUpload").onclick = async () => {
      try {
        status(body, "Encrypting in your browser…");
        const backup = await j("/api/backup/export");
        const encrypted = await window.AllBotCrypto.encryptJson(pass(), backup);
        const r = await j("/api/e2ee/blob", { method: "PUT", body: JSON.stringify(encrypted) });
        status(body, `Uploaded ciphertext only (${Math.round(encrypted.ciphertext.length / 1024)} KB) at ${new Date(r.updatedAt).toLocaleTimeString()}.`);
      } catch (e) { status(body, e.message); }
    };
    body.querySelector("#e2eeRestore").onclick = async () => {
      try {
        status(body, "Downloading & decrypting in your browser…");
        const { blob: fresh } = await j("/api/e2ee/blob");
        const data = await window.AllBotCrypto.decryptJson(pass(), fresh);
        const botsCount = data.bots?.length ?? 0;
        if (!confirm(`Decrypt OK. Restore backup with ${botsCount} bots? This replaces bots/memory/schedules/groups on this server.`)) {
          status(body, "Restore cancelled."); return;
        }
        await j("/api/backup/import", { method: "POST", body: JSON.stringify(data) });
        status(body, "Restored. Reloading…");
        setTimeout(() => location.reload(), 800);
      } catch (e) { status(body, e.message); }
    };
    body.querySelector("#e2eeLockSession").onclick = () => {
      body.querySelector("#e2eePass").value = "";
      status(body, "Session locked — passphrase cleared from this page.");
    };
    body.querySelector("#e2eeDelete").onclick = async () => {
      try { await j("/api/e2ee/blob", { method: "DELETE" }); status(body, "Encrypted blob deleted from server."); }
      catch (e) { status(body, e.message); }
    };
  };

  /* ================= 7. Public API + webhooks ================= */
  F("#apiBtn").onclick = async () => {
    const [tokens, hooks] = await Promise.all([
      j("/api/api-tokens").catch((e) => ({ error: e.message })),
      j("/api/webhooks").catch((e) => ({ error: e.message }))]);
    if (tokens.error) { openFeature("🔌 API & webhooks", `<p class="error-text">${escF(tokens.error)}</p>`); return; }
    const body = openFeature("🔌 Public API & webhooks",
      `<p class="muted">Call AllBot from your own scripts:
       <code>Authorization: Bearer abt_…</code> to <code>/api/v1/bots</code>,
       <code>/api/v1/chat</code>, <code>/api/v1/tasks</code> (see docs/openapi.yaml).
       Tokens are shown once; only hashes are stored.</p>
       <h4>API tokens</h4>
       <div class="inline-form wrap"><input id="tokName" placeholder="Token name">
         ${["bots:read", "chat:write", "tasks:read", "tasks:write"].map((s) =>
           `<label class="check"><input type="checkbox" class="tokScope" value="${s}" checked> ${s}</label>`).join("")}
         <button id="tokCreate" class="primary-btn">Create token</button></div>
       <p class="extras-status" role="status" aria-live="polite"></p>
       <div id="tokList">${tokens.length ? tokens.map((t) => row(
         `${t.name} ${t.prefix}${t.revokedAt ? " (revoked)" : ""}`,
         `${t.scopes.join(", ")} · created ${new Date(t.createdAt).toLocaleDateString()}`,
         t.revokedAt ? "" : `<button class="ghost-btn" data-revoke="${t.id}">Revoke</button>`)).join("")
         : '<p class="muted">No tokens yet.</p>'}</div>
       <h4>Webhooks (HMAC-signed)</h4>
       <p class="muted">Events: chat.completed, task.created, task.completed, approval.required.
       Verify header <code>x-allbot-signature: sha256=HMAC_SHA256(secret, rawBody)</code>.</p>
       <div class="inline-form wrap"><input id="whUrl" placeholder="https://example.com/hook" inputmode="url">
         <button id="whCreate" class="primary-btn">Add webhook</button></div>
       <div id="whList">${hooks.length ? hooks.map((w) => row(w.url,
         `${w.events.join(", ")}${w.lastDelivery ? ` · last: ${w.lastDelivery.ok ? "ok" : w.lastDelivery.error}` : ""}`,
         `<button class="ghost-btn" data-whtest="${w.id}">Test</button>
          <button class="ghost-btn" data-whdel="${w.id}">Delete</button>`)).join("")
         : '<p class="muted">No webhooks yet.</p>'}</div>`);
    body.querySelector("#tokCreate").onclick = async () => {
      try {
        const r = await j("/api/api-tokens", { method: "POST", body: JSON.stringify({
          name: body.querySelector("#tokName").value || "API token",
          scopes: [...body.querySelectorAll(".tokScope:checked")].map((x) => x.value) }) });
        status(body, "");
        body.querySelector(".extras-status").innerHTML =
          `Copy now (shown once): <code>${escF(r.token)}</code>`;
      } catch (e) { status(body, e.message); }
    };
    body.querySelectorAll("[data-revoke]").forEach((b) => b.onclick = async () => {
      await j(`/api/api-tokens/${b.dataset.revoke}`, { method: "DELETE" }); F("#apiBtn").click();
    });
    body.querySelector("#whCreate").onclick = async () => {
      try {
        const r = await j("/api/webhooks", { method: "POST",
          body: JSON.stringify({ url: body.querySelector("#whUrl").value }) });
        body.querySelector(".extras-status").innerHTML =
          `Signing secret (shown once): <code>${escF(r.secret)}</code>`;
      } catch (e) { status(body, e.message); }
    };
    body.querySelectorAll("[data-whtest]").forEach((b) => b.onclick = async () => {
      b.textContent = "Sending…";
      const r = await j(`/api/webhooks/${b.dataset.whtest}/test`, { method: "POST", body: "{}" });
      status(body, r.ok ? "Test webhook delivered ✅" : `Delivery failed: ${r.delivery?.error || "unknown"}`);
      b.textContent = "Test";
    });
    body.querySelectorAll("[data-whdel]").forEach((b) => b.onclick = async () => {
      await j(`/api/webhooks/${b.dataset.whdel}`, { method: "DELETE" }); F("#apiBtn").click();
    });
  };

  /* ================= 9. Local analytics ================= */
  F("#analyticsBtn").onclick = async () => {
    const a = await j("/api/analytics");
    const fmt = (n) => n.toLocaleString();
    const chart = (title, rows) => `<h4>${title}</h4>` + L.barChartSvg(
      rows.map((r) => ({ key: r.key, value: r.estTokens,
        label: `${fmt(r.estTokens)} tok · ${r.runs} runs` })), { title });
    const body = openFeature("📈 Usage analytics (local)",
      `<p class="muted">${escF(a.note)}</p>
       <p><strong>${fmt(a.totals.runs)}</strong> runs ·
          <strong>~${fmt(a.totals.estTokens)}</strong> est. tokens ·
          <strong>${a.tasks.schedulesEnabled}/${a.tasks.schedules}</strong> schedules on ·
          <strong>${a.tasks.approvalsPending}</strong> approvals pending</p>
       ${chart("Est. tokens by bot", a.byBot)}
       ${chart("Est. tokens by engine", a.byEngine)}
       ${chart("Est. tokens by kind", a.byKind)}
       <h4>Est. tokens per day (14 days)</h4>
       ${L.barChartSvg(a.byDay.map((d) => ({ key: d.day.slice(5), value: d.estTokens,
         label: `${fmt(d.estTokens)} tok · ${d.runs} runs` })), { title: "tokens per day" })}
       <div class="inline-form"><button id="csvBtn" class="primary-btn">⬇ Export CSV</button></div>
       <p class="extras-status" role="status" aria-live="polite"></p>`);
    body.querySelector("#csvBtn").onclick = async () => {
      const res = await api("/api/analytics.csv");
      if (!res.ok) { status(body, "CSV export failed."); return; }
      const url = URL.createObjectURL(await res.blob());
      const link = document.createElement("a");
      link.href = url; link.download = "allbot-usage.csv"; link.click();
      URL.revokeObjectURL(url);
    };
  };
})();
