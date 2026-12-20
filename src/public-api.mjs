// Public API tokens + outbound webhooks (feature 7).
// Tokens are shown once; only their SHA-256 hash is stored.
// Webhook deliveries are signed with HMAC-SHA256 over the raw JSON body.
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { assertPublicUrl } from "./security.mjs";

export const API_SCOPES = ["bots:read", "chat:write", "tasks:read", "tasks:write"];
export const WEBHOOK_EVENTS = ["chat.completed", "task.created", "task.completed",
  "approval.required", "webhook.test"];

export const hashToken = (token) =>
  createHash("sha256").update(String(token)).digest("hex");

export function createApiTokenRecord({ name = "API token", scopes = ["bots:read"] } = {}) {
  const clean = [...new Set((Array.isArray(scopes) ? scopes : [])
    .filter((s) => API_SCOPES.includes(s)))];
  if (!clean.length) throw new Error(`scopes must include at least one of: ${API_SCOPES.join(", ")}`);
  const token = "abt_" + randomBytes(32).toString("base64url");
  return { token, record: {
    id: "tok_" + randomBytes(6).toString("hex"),
    name: String(name).slice(0, 60) || "API token",
    prefix: token.slice(0, 12) + "…",
    hash: hashToken(token), scopes: clean,
    createdAt: new Date().toISOString(), lastUsedAt: null, revokedAt: null,
  } };
}

export function publicTokenRecord(r) {
  const { hash, ...rest } = r;
  return rest;
}

/** Returns the token record for a Bearer header value, or null. */
export function verifyApiToken(records, header) {
  const m = /^Bearer\s+(abt_[\w-]+)$/.exec(String(header || "").trim());
  if (!m) return null;
  const given = Buffer.from(hashToken(m[1]));
  for (const r of records || []) {
    if (r.revokedAt || !r.hash) continue;
    const stored = Buffer.from(r.hash);
    if (stored.length === given.length && timingSafeEqual(stored, given)) return r;
  }
  return null;
}

export const hasScope = (record, scope) => !!record?.scopes?.includes(scope);

export function createWebhookRecord({ url, events, secret } = {}) {
  let parsed;
  try { parsed = new URL(String(url || "")); } catch { throw new Error("webhook url is invalid"); }
  if (!["http:", "https:"].includes(parsed.protocol)) throw new Error("webhook url must be http/https");
  const clean = [...new Set((Array.isArray(events) && events.length ? events : WEBHOOK_EVENTS)
    .filter((e) => WEBHOOK_EVENTS.includes(e)))];
  if (!clean.length) throw new Error(`events must include at least one of: ${WEBHOOK_EVENTS.join(", ")}`);
  const finalSecret = String(secret || "") || "whsec_" + randomBytes(24).toString("base64url");
  return { secret: finalSecret, record: {
    id: "wh_" + randomBytes(6).toString("hex"),
    url: parsed.href, events: clean, secret: finalSecret,
    createdAt: new Date().toISOString(), lastDelivery: null,
  } };
}

export function publicWebhookRecord(r) {
  const { secret, ...rest } = r;
  return { ...rest, secretSet: !!secret };
}

export const signWebhook = (secret, rawBody) =>
  "sha256=" + createHmac("sha256", String(secret)).update(String(rawBody)).digest("hex");

export function verifyWebhookSignature(secret, rawBody, signature) {
  const expected = Buffer.from(signWebhook(secret, rawBody));
  const given = Buffer.from(String(signature || ""));
  return expected.length === given.length && timingSafeEqual(expected, given);
}

/** Deliver one event to every subscribed webhook. Never throws; records
 *  lastDelivery on each record. Returns per-webhook results. */
export async function deliverWebhooks(store, event, payload, fetchImpl = fetch) {
  const hooks = (store.data.webhooks || []).filter((w) => w.events?.includes(event));
  const results = [];
  for (const hook of hooks) {
    const body = JSON.stringify({ event, at: new Date().toISOString(), data: payload });
    const delivery = { at: new Date().toISOString(), event, ok: false, status: null, error: null };
    try {
      // SSRF guard: webhook URLs are user-supplied. DNS is checked only for
      // the real fetch (injected test fetches skip DNS, same as connectors).
      await assertPublicUrl(hook.url, { resolveDns: fetchImpl === fetch });
      const res = await fetchImpl(hook.url, {
        method: "POST",
        headers: { "content-type": "application/json",
          "x-allbot-event": event,
          "x-allbot-delivery": "dlv_" + randomBytes(6).toString("hex"),
          "x-allbot-signature": signWebhook(hook.secret, body) },
        body, signal: AbortSignal.timeout(10000),
      });
      delivery.status = res.status;
      delivery.ok = res.ok;
      if (!res.ok) delivery.error = `HTTP ${res.status}`;
    } catch (e) { delivery.error = e.message; }
    hook.lastDelivery = delivery;
    results.push({ id: hook.id, ...delivery });
  }
  if (hooks.length) store.save();
  return results;
}
