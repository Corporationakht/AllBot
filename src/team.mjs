// Team: members + invites stored in the local store. Invite tokens are
// returned exactly once at creation; only their SHA-256 hash is stored.
// Roles come from the authenticated user's email (see auth.mjs):
//   local / legacy-token mode          -> owner
//   email matches a team member        -> that member's role
//   first ALLBOT_ALLOWED_EMAILS email  -> owner (bootstrap / lockout guard)
//   no members yet and no allowlist    -> owner (single-user bootstrap)
//   anyone else                        -> "none" (may only accept an invite)
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { id, now } from "./store.mjs";

export const ROLES = ["owner", "admin", "member", "viewer"];
export const INVITE_TTL_MS = 7 * 24 * 3600 * 1000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const normalizeEmail = (e) => String(e || "").trim().toLowerCase();
export const hashToken = (token) =>
  createHash("sha256").update(String(token || "")).digest("hex");

export function ensureTeam(store) {
  store.data.team ||= { members: [], invites: [] };
  store.data.team.members ||= [];
  store.data.team.invites ||= [];
  return store.data.team;
}

export function roleForUser(store, user = {}, auth = {}) {
  const team = ensureTeam(store);
  if (!user.email) return "owner"; // local/demo or legacy token
  const email = normalizeEmail(user.email);
  const member = team.members.find((m) => normalizeEmail(m.email) === email);
  if (member) return ROLES.includes(member.role) ? member.role : "viewer";
  const allowed = (auth.allowedEmails || []).map(normalizeEmail);
  if (allowed.length) return email === allowed[0] ? "owner" : "none";
  return team.members.length ? "none" : "owner";
}

export const isManager = (role) => role === "owner" || role === "admin";
// Private bots are visible to owner/admin only; shared bots to the team.
export const canSeeBot = (role, bot) =>
  isManager(role) || (bot?.visibility || "shared") !== "private";

const publicInvite = ({ tokenHash, ...rest }) => rest;
export function publicTeam(store, role, user = {}) {
  const team = ensureTeam(store);
  const manager = isManager(role);
  return {
    role, email: user.email || null, roles: ROLES,
    members: role === "none" ? [] : team.members,
    invites: manager ? team.invites.filter((i) => i.status === "pending").map(publicInvite) : [],
  };
}

// Record the inviting owner/admin as a member so forming a team can
// never lock the owner out (role lookup is by member email afterwards).
export function ensureSelfMember(store, user, role) {
  if (!user?.email || !isManager(role)) return;
  const team = ensureTeam(store);
  const email = normalizeEmail(user.email);
  if (!team.members.some((m) => normalizeEmail(m.email) === email)) {
    team.members.push({ id: id("tm"), email, role, userId: user.userId || null, joinedAt: now() });
  }
}

export function createInvite(store, { email, role, invitedBy } = {}) {
  const team = ensureTeam(store);
  const clean = normalizeEmail(email);
  if (!EMAIL_RE.test(clean)) throw new Error("A valid invite email is required");
  if (!ROLES.includes(role)) throw new Error(`Role must be one of: ${ROLES.join(", ")}`);
  if (team.members.some((m) => normalizeEmail(m.email) === clean)) {
    throw new Error(`${clean} is already a team member`);
  }
  // A fresh invite supersedes any pending one for the same email.
  for (const inv of team.invites) {
    if (inv.status === "pending" && normalizeEmail(inv.email) === clean) inv.status = "revoked";
  }
  const token = randomBytes(32).toString("base64url");
  const invite = { id: id("inv"), email: clean, role, tokenHash: hashToken(token),
    status: "pending", invitedBy: invitedBy || null, createdAt: now(),
    expiresAt: new Date(Date.now() + INVITE_TTL_MS).toISOString(), acceptedAt: null };
  team.invites.push(invite);
  return { invite: publicInvite(invite), token };
}

export function acceptInvite(store, { token, email, userId } = {}) {
  const team = ensureTeam(store);
  const clean = normalizeEmail(email);
  if (!clean) throw new Error("Sign in with the invited email account to accept an invite");
  if (!token) throw new Error("Invite token is required");
  const given = Buffer.from(hashToken(token));
  const invite = team.invites.find((i) => {
    const stored = Buffer.from(String(i.tokenHash || ""));
    return stored.length === given.length && timingSafeEqual(stored, given);
  });
  if (!invite) throw new Error("Invite token not recognized");
  if (invite.status !== "pending") throw new Error(`Invite is ${invite.status}`);
  if (new Date(invite.expiresAt) <= new Date()) {
    invite.status = "expired";
    throw new Error("Invite has expired — ask an owner/admin for a new one");
  }
  if (normalizeEmail(invite.email) !== clean) {
    throw new Error(`This invite was issued for ${invite.email}; sign in with that email`);
  }
  invite.status = "accepted";
  invite.acceptedAt = now();
  let member = team.members.find((m) => normalizeEmail(m.email) === clean);
  if (member) { member.role = invite.role; member.userId = userId || member.userId; }
  else {
    member = { id: id("tm"), email: clean, role: invite.role,
      userId: userId || null, joinedAt: now() };
    team.members.push(member);
  }
  return { member, role: member.role };
}

export function revokeInvite(store, inviteId) {
  const invite = ensureTeam(store).invites.find((i) => i.id === inviteId);
  if (!invite) throw new Error("invite not found");
  if (invite.status === "pending") invite.status = "revoked";
  return publicInvite(invite);
}

const owners = (team) => team.members.filter((m) => m.role === "owner");

export function updateMemberRole(store, memberId, role, actorRole) {
  const team = ensureTeam(store);
  if (!ROLES.includes(role)) throw new Error(`Role must be one of: ${ROLES.join(", ")}`);
  const member = team.members.find((m) => m.id === memberId);
  if (!member) throw new Error("member not found");
  if (actorRole === "admin" && (member.role === "owner" || role === "owner")) {
    throw new Error("Admins cannot change owners or grant the owner role");
  }
  if (member.role === "owner" && role !== "owner" && owners(team).length <= 1) {
    throw new Error("Cannot demote the last owner");
  }
  member.role = role;
  return member;
}

export function removeMember(store, memberId, actorRole) {
  const team = ensureTeam(store);
  const member = team.members.find((m) => m.id === memberId);
  if (!member) throw new Error("member not found");
  if (actorRole === "admin" && member.role === "owner") {
    throw new Error("Admins cannot remove owners");
  }
  if (member.role === "owner" && owners(team).length <= 1) {
    throw new Error("Cannot remove the last owner");
  }
  team.members = team.members.filter((m) => m.id !== memberId);
  return { ok: true, removed: member.email };
}
