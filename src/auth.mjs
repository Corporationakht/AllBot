import { timingSafeEqual } from "node:crypto";

export function loadAuthConfig(env = process.env) {
  return { legacyToken: env.ALLBOT_TOKEN || "" };
}

export function publicAuthConfig(auth) {
  return { mode: auth.legacyToken ? "token" : "local" };
}

export class AuthError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

function tokenEquals(given, expected) {
  const a = Buffer.from(String(given || "")), b = Buffer.from(String(expected || ""));
  return a.length === b.length && a.length > 0 && timingSafeEqual(a, b);
}

export function createAuthenticator(auth) {
  return async function authenticate(req) {
    if (!auth.legacyToken) return { user: { userId: "local", email: null } };
    if (tokenEquals(req.headers["x-allbot-token"], auth.legacyToken)) {
      return { user: { userId: "legacy-token", email: null } };
    }
    throw new AuthError(401, "unauthorized");
  };
}
