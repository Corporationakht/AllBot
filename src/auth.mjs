import { createPublicKey, verify as cryptoVerify, timingSafeEqual } from "node:crypto";

const b64urlJson = (part) => JSON.parse(Buffer.from(part, "base64url").toString("utf8"));

export function frontendApiFromPublishableKey(key) {
  if (!key) return null;
  const encoded = String(key).split("_").slice(2).join("_");
  if (!encoded) return null;
  try {
    const host = Buffer.from(encoded, "base64url").toString("utf8").replace(/\$+$/, "");
    if (!/^[a-z0-9.-]+$/i.test(host) || !host.includes(".")) return null;
    return `https://${host}`;
  } catch { return null; }
}

function normalizeOrigin(value) {
  if (!value) return null;
  const url = new URL(value);
  if (url.protocol !== "https:" && url.hostname !== "localhost" && url.hostname !== "127.0.0.1") {
    throw new Error("CLERK_FRONTEND_API_URL must use https");
  }
  return url.origin;
}

const splitList = (value) => String(value || "").split(",").map((s) => s.trim()).filter(Boolean);

export function loadAuthConfig(env = process.env) {
  const publishableKey = env.CLERK_PUBLISHABLE_KEY || "";
  const frontendApiUrl = normalizeOrigin(env.CLERK_FRONTEND_API_URL || "")
    || frontendApiFromPublishableKey(publishableKey);
  if (publishableKey && !frontendApiUrl) {
    throw new Error("Invalid CLERK_PUBLISHABLE_KEY; set CLERK_FRONTEND_API_URL explicitly");
  }
  if (!publishableKey && env.CLERK_FRONTEND_API_URL) {
    throw new Error("CLERK_FRONTEND_API_URL is set but CLERK_PUBLISHABLE_KEY is empty");
  }
  return {
    publishableKey,
    frontendApiUrl,
    clerkEnabled: Boolean(publishableKey || frontendApiUrl),
    legacyToken: env.ALLBOT_TOKEN || "",
    allowedEmails: splitList(env.ALLBOT_ALLOWED_EMAILS).map((e) => e.toLowerCase()),
    authorizedParties: splitList(env.ALLBOT_AUTHORIZED_PARTIES),
  };
}

export function publicAuthConfig(auth) {
  return {
    mode: auth.clerkEnabled ? "clerk" : auth.legacyToken ? "token" : "local",
    clerkPublishableKey: auth.publishableKey || null,
    clerkFrontendApiUrl: auth.frontendApiUrl || null,
    warning: auth.clerkEnabled ? null
      : "Clerk is not configured. Local/demo mode: anyone who can reach this server can use your bots. Set CLERK_PUBLISHABLE_KEY before exposing it.",
  };
}

export class AuthError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export function createClerkVerifier(auth, { fetchFn = fetch, now = () => Date.now(), cacheTtlMs = 3600000 } = {}) {
  let cache = null; // { keys: Map<kid, KeyObject>, expiresAt }
  async function loadKeys(force = false) {
    if (!force && cache && cache.expiresAt > now()) return cache.keys;
    const res = await fetchFn(`${auth.frontendApiUrl}/.well-known/jwks.json`,
      { signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw new AuthError(503, "Cannot reach Clerk JWKS to verify sign-in");
    const { keys = [] } = await res.json();
    const map = new Map();
    for (const jwk of keys) {
      if (jwk.kty === "RSA" && jwk.kid) {
        try { map.set(jwk.kid, createPublicKey({ key: jwk, format: "jwk" })); } catch { /* skip bad key */ }
      }
    }
    if (!map.size) throw new AuthError(503, "Clerk JWKS contains no usable RSA keys");
    cache = { keys: map, expiresAt: now() + cacheTtlMs };
    return map;
  }

  return async function verifyClerkToken(token) {
    const parts = String(token || "").split(".");
    if (parts.length !== 3) throw new AuthError(401, "Invalid Clerk session token");
    let header, payload;
    try { header = b64urlJson(parts[0]); payload = b64urlJson(parts[1]); }
    catch { throw new AuthError(401, "Invalid Clerk session token"); }
    if (header.alg !== "RS256" || !header.kid) throw new AuthError(401, "Invalid Clerk session token");
    let key = (await loadKeys()).get(header.kid);
    if (!key) key = (await loadKeys(true)).get(header.kid); // key rotation
    if (!key) throw new AuthError(401, "Unknown Clerk signing key");
    const ok = cryptoVerify("RSA-SHA256", Buffer.from(`${parts[0]}.${parts[1]}`),
      key, Buffer.from(parts[2], "base64url"));
    if (!ok) throw new AuthError(401, "Invalid Clerk session token signature");
    const skew = 60; // seconds, matches Clerk SDK tolerance
    const nowSec = Math.floor(now() / 1000);
    if (payload.iss !== auth.frontendApiUrl) throw new AuthError(401, "Token issuer is not this Clerk instance");
    if (!payload.sub) throw new AuthError(401, "Token has no subject");
    if (typeof payload.exp !== "number" || payload.exp < nowSec - skew) {
      throw new AuthError(401, "Clerk session token expired");
    }
    if (typeof payload.nbf === "number" && payload.nbf > nowSec + skew) {
      throw new AuthError(401, "Clerk session token not yet valid");
    }
    if (auth.authorizedParties.length && !auth.authorizedParties.includes(payload.azp)) {
      throw new AuthError(401, "Token was issued for an origin that is not allowed here");
    }
    const email = String(payload.email || payload.email_address || payload.primary_email_address || "").toLowerCase();
    if (auth.allowedEmails.length) {
      if (!email) throw new AuthError(403,
        "ALLBOT_ALLOWED_EMAILS is set but your Clerk token has no email claim. Add an email claim via a Clerk JWT template (Sessions → Customize session token) or clear the allowlist.");
      if (payload.email_verified === false) throw new AuthError(403, "Your email address is not verified");
      if (!auth.allowedEmails.includes(email)) {
        throw new AuthError(403, "This account is not on the AllBot allowlist");
      }
    }
    return { userId: payload.sub, email: email || null, sessionId: payload.sid || null };
  };
}

function tokenEquals(given, expected) {
  const a = Buffer.from(String(given || "")), b = Buffer.from(String(expected || ""));
  return a.length === b.length && a.length > 0 && timingSafeEqual(a, b);
}

/** Returns { user } or throws AuthError. Local mode (no Clerk, no token) passes. */
export function createAuthenticator(auth, options = {}) {
  const verifyClerk = auth.clerkEnabled ? createClerkVerifier(auth, options) : null;
  return async function authenticate(req) {
    if (auth.legacyToken && tokenEquals(req.headers["x-allbot-token"], auth.legacyToken)) {
      return { user: { userId: "legacy-token", email: null } };
    }
    if (!auth.clerkEnabled) {
      if (auth.legacyToken) throw new AuthError(401, "unauthorized");
      return { user: { userId: "local", email: null } };
    }
    const header = req.headers.authorization || "";
    const cookie = /(?:^|;\s*)__session=([^;]+)/.exec(req.headers.cookie || "")?.[1];
    const token = header.startsWith("Bearer ") ? header.slice(7) : cookie && decodeURIComponent(cookie);
    if (!token) throw new AuthError(401, "Sign in with Clerk to use AllBot");
    return { user: await verifyClerk(token) };
  };
}
