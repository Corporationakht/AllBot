# Team

👥 Team (sidebar) lets several signed-in people share one AllBot server
with roles. Members and invites live in the local store
(`store.team = { members, invites }`).

## Roles

Role comes from the authenticated user's email (Clerk session token;
see [AUTH-CLERK.md](AUTH-CLERK.md)):

| Situation | Role |
| --- | --- |
| Local/demo mode or legacy token (no email) | `owner` |
| Email matches a team member | that member's role |
| First email in `ALLBOT_ALLOWED_EMAILS` | `owner` (bootstrap / lockout guard) |
| No members yet and no allowlist | `owner` (single-user bootstrap) |
| Anyone else | `none` — may only view `/api/team` and accept an invite |

- **owner / admin** — manage members & invites, see private bots,
  change bot visibility, export/import backups, view audit log.
  Admins cannot invite, promote, demote, or remove owners.
  The last owner cannot be demoted or removed.
- **member** — chat with shared bots, create shared bots, use features.
  Cannot manage the team or change bot visibility.
- **viewer** — read-only: every non-GET API call is blocked
  (chat and bot config included), except accepting an invite and the
  sync heartbeat.

When an owner/admin first invites or manages members, they are recorded
as a member themselves, so forming a team never locks the owner out.

> If `ALLBOT_ALLOWED_EMAILS` is set, invited teammates must also be on
> that allowlist (authentication runs before team roles), with the owner
> first. Or leave the allowlist empty and let team roles decide — but
> set it (or invite promptly) before exposing the server, because with
> no members and no allowlist the first signed-in user is owner.

## Invites

```text
GET    /api/team                          role, members, pending invites (managers)
GET    /api/team/invites                  pending invites (owner/admin)
POST   /api/team/invites   { email, role } -> { invite, token, acceptPath }
DELETE /api/team/invites/:id              revoke
POST   /api/team/accept    { token }      signed-in email must match the invite
PATCH  /api/team/members/:id  { role }
DELETE /api/team/members/:id
```

The invite token is returned **once**; only its SHA-256 hash is stored.
Invites expire in 7 days; a new invite for the same email revokes the
old pending one. AllBot sends no email itself — share the
`/?invite=TOKEN` link (opening it pre-fills the Team dialog) or the raw
token with the invitee, who must sign in with the invited email.

## Bot visibility

Every bot has `visibility: "shared" | "private"` (default `shared`,
set in config, via `POST/PATCH /api/bots`, or in the Team dialog).
Private bots are visible only to owner/admin: they are filtered from
`GET /api/bots`, history search, groups, and Chief delegation for
member/viewer, and direct chat/messages/files/skills access returns
404. Only owner/admin can create private bots or change visibility.

## Limits

- One team per server; no per-user bot ownership (private means
  owner/admin-only, not "only its creator").
- Shared memory, schedules, notifications, connectors, and skills are
  server-wide, not per-member.
- No invite emails, password resets, or SSO beyond Clerk.
