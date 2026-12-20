import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

export function isPrivateIp(ip) {
  const s = String(ip || "").toLowerCase().replace(/^::ffff:/, "");
  if (s === "::1" || s.startsWith("fe80:") || s.startsWith("fc") || s.startsWith("fd")) return true;
  const p = s.split(".").map(Number);
  if (p.length !== 4 || p.some(Number.isNaN)) return false;
  return p[0] === 10 || p[0] === 127 || p[0] === 0 ||
    (p[0] === 172 && p[1] >= 16 && p[1] <= 31) ||
    (p[0] === 192 && p[1] === 168) ||
    (p[0] === 169 && p[1] === 254) ||
    (p[0] === 100 && p[1] >= 64 && p[1] <= 127);
}

/** SSRF guard for user-supplied URLs (browser agent, RSS, webhook, forms).
 *  Blocks loopback/private/link-local/metadata targets. DNS is checked
 *  when using the real fetch; injected test fetches skip DNS only. */
export async function assertPublicUrl(raw, { resolveDns = true } = {}) {
  let url;
  try { url = new URL(String(raw || "")); } catch { throw new Error("Invalid URL"); }
  if (!["http:", "https:"].includes(url.protocol)) throw new Error("Only http/https URLs");
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") ||
      host === "metadata.google.internal") {
    throw new Error("Blocked private/local URL");
  }
  if (isIP(host)) {
    if (isPrivateIp(host)) throw new Error("Blocked private/local URL");
    return url;
  }
  if (resolveDns) {
    const records = await lookup(host, { all: true }).catch(() => []);
    if (!records.length) throw new Error(`Cannot resolve host: ${host}`);
    if (records.some((r) => isPrivateIp(r.address))) throw new Error("Blocked private/local URL");
  }
  return url;
}

const SECRET_ENV = /(SECRET|TOKEN|PASSWORD|PRIVATE|API_KEY|_KEY$)/i;
const KEEP_ENV = new Set(["PATH", "HOME", "USER", "LOGNAME", "SHELL", "LANG", "LC_ALL",
  "TERM", "TZ", "TMPDIR", "XDG_CONFIG_HOME", "XDG_DATA_HOME", "XDG_CACHE_HOME",
  "NODE_PATH", "SSL_CERT_FILE", "SSL_CERT_DIR"]);

/** Environment for provider CLIs: keep what CLIs need to find their own
 *  login, strip AllBot/server secrets so a prompt-injected bot cannot
 *  read them from its own environment. */
export function cliEnv(botEnv = {}, base = process.env) {
  const out = {};
  for (const [k, v] of Object.entries(base)) {
    if (KEEP_ENV.has(k) || k.startsWith("LC_") || k.startsWith("XDG_")) out[k] = v;
    else if (!SECRET_ENV.test(k) && !k.startsWith("CLERK_") && !k.startsWith("ALLBOT_") &&
             !k.startsWith("VAPID_")) out[k] = v;
  }
  for (const [k, v] of Object.entries(botEnv || {})) {
    if (/^[A-Z_][A-Z0-9_]*$/i.test(k)) out[k] = String(v);
  }
  return out;
}

export const SECURITY_HEADERS = {
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "referrer-policy": "no-referrer",
  "cross-origin-opener-policy": "same-origin",
};
