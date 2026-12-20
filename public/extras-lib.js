/* Pure helpers for extras.js (voice sentence queue, analytics SVG bars).
   No DOM access here so Node tests can load this file via vm. */
(function () {
  "use strict";

  /* Split streamed text into speakable sentences. Returns [sentences, rest]
     where rest is the incomplete tail to keep buffering. */
  function splitSentences(buffer) {
    const sentences = [];
    let rest = String(buffer || "");
    const re = /^([\s\S]*?[.!?…]+["')\]]?)\s+([\s\S]*)$/;
    let m;
    while ((m = re.exec(rest)) && m[1].trim().length >= 2) {
      sentences.push(m[1].trim());
      rest = m[2];
    }
    // Very long run-on with no punctuation: speak it in chunks anyway.
    if (rest.length > 220) {
      const cut = rest.lastIndexOf(" ", 220);
      if (cut > 80) { sentences.push(rest.slice(0, cut).trim()); rest = rest.slice(cut + 1); }
    }
    return [sentences, rest];
  }

  /* Strip markdown that sounds bad read aloud. */
  function speakable(text) {
    return String(text || "")
      .replace(/```[\s\S]*?```/g, " code block omitted. ")
      .replace(/`([^`]+)`/g, "$1")
      .replace(/\*\*([^*]+)\*\*/g, "$1")
      .replace(/[#>*_~-]{1,}/g, " ")
      .replace(/https?:\/\/\S+/g, "link")
      .replace(/\s+/g, " ").trim();
  }

  /* Is this interim transcript probably the user barging in, rather than
     the recognizer hearing the bot's own TTS? Basic heuristic only. */
  function isBargeIn(interim, currentlySpeaking) {
    const heard = String(interim || "").trim().toLowerCase();
    if (heard.length < 4) return false;
    const speaking = String(currentlySpeaking || "").toLowerCase();
    return !speaking.includes(heard);
  }

  const escSvg = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* Horizontal SVG bar chart, no library. rows: [{key, value, label}] */
  function barChartSvg(rows, { width = 640, rowH = 26, title = "" } = {}) {
    const list = (rows || []).filter((r) => r && Number.isFinite(r.value));
    if (!list.length) return `<p class="muted">No data yet.</p>`;
    const max = Math.max(...list.map((r) => r.value), 1);
    const labelW = 150, valueW = 110, barW = width - labelW - valueW;
    const height = list.length * rowH + 8;
    const bars = list.map((r, i) => {
      const y = 4 + i * rowH;
      const w = Math.max(2, Math.round((r.value / max) * barW));
      return `<text x="0" y="${y + 16}" class="chart-label">${escSvg(r.key)}</text>` +
        `<rect x="${labelW}" y="${y + 4}" width="${w}" height="14" rx="4" class="chart-bar">` +
        `<title>${escSvg(r.key)}: ${escSvg(r.label ?? r.value)}</title></rect>` +
        `<text x="${labelW + w + 8}" y="${y + 16}" class="chart-value">${escSvg(r.label ?? r.value)}</text>`;
    }).join("");
    return `<svg class="chart" viewBox="0 0 ${width} ${height}" role="img" ` +
      `aria-label="${escSvg(title || "bar chart")}" preserveAspectRatio="xMinYMin meet">${bars}</svg>`;
  }

  globalThis.AllBotExtrasLib = { splitSentences, speakable, isBargeIn, barChartSvg };
})();
