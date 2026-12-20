# Roadmap

Direction: **server/web first** — a self-hosted Node server, web/PWA UI,
Clerk sign-in, and official provider CLIs signed in locally on the user's
own machine. The Android APK is **experimental** and comes later, after
the server/web path is solid. See [ARCHITECTURE.md](ARCHITECTURE.md).

This is a rough plan, not a promise; order can change. Ideas and pull
requests are welcome — see [CONTRIBUTING.md](../CONTRIBUTING.md).

## Done

- [x] MVP: bot roster, streaming chat, engine registry, history, PWA UI
- [x] Engine registry for the major official CLIs (Claude Code, Codex,
      Muse, Antigravity, Copilot, Grok, Cursor, OpenCode, Kimi, Amp,
      Kiro, Cline, …) — [ENGINES.md](ENGINES.md)
- [x] Clerk sign-in (Google/GitHub/email) + email allowlist —
      [AUTH-CLERK.md](AUTH-CLERK.md)
- [x] VPS deploy helpers (systemd unit + install script in `deploy/`)
- [x] CI running `npm test` on push and pull requests
- [x] Default team of exactly **Chief + Research**, chat opens on Chief,
      **＋ Custom bot** for your own bots
- [x] Chief delegation: Chief assigns sub-tasks to Research/custom bots
      (max 3, in parallel) and combines the results
- [x] Shared memory: facts/preferences injected into every bot's prompt
- [x] Scheduled tasks per bot (daily/weekly/interval) + in-app
      notifications; results land in the bot's chat
- [x] File/image attachments (text read inline; images/PDFs via the bot
      CLI's own tools) + per-bot file list/download
- [x] Voice input + spoken replies via browser speech APIs
- [x] Group chat: several bots in one room, Chief moderating, answering
      in turn
- [x] Action approvals: send/post/delete/pay/deploy-style requests pause
      for explicit approve/reject
- [x] History search across all bots
- [x] Phone ↔ laptop sync: same Clerk account + your own server = same
      bots/history/memory/schedules on every screen
- [x] Bot templates (Konten, Server, Riset Mendalam, Coding, Penulis,
      Data) — one-click create
- [x] Usage/quota estimate per engine + Chief auto-pick of a freer engine
      over a user-set quota

How each feature works and where it stops: [FEATURES.md](FEATURES.md).

- [x] Connectors, browser agent, safe computer control + audit, skills
- [x] Onboarding, Web Push (VAPID), backup export/import, engine fallback
- [x] Desktop Electron scaffold + installable PWA, release tooling + update check

## Now — server/web polish

- [ ] Fix file download under Clerk/token auth (download link must carry
      auth instead of being a plain browser link)
- [x] Weekday picker for weekly schedules
      UI currently defaults to Monday)
- [ ] Quota inputs in the 📊 panel (today quotas are set via
      `PATCH /api/usage/settings`; the panel only has the auto-pick toggle)
- [ ] Push notifications when the page is closed (today: in-app panel +
      browser notification only while the page is open)
- [ ] Auto-extracted memory suggestions (today memory is manual), with
      per-bot scoping so long memories don't bloat every prompt
- [ ] Group chat: bots see each other's replies, attachments/approvals in
      groups, delete-group
- [ ] Engine session resume (`--continue`-style flags) instead of history
      replay
- [ ] Multi-user with per-user bot rosters (today all allowlisted users
      share one team/memory)
- [ ] One-command VPS installer with tunnel + HTTPS

## Later — Android APK (experimental)

The APK already exists as an experiment (native UI, on-device
bots/history/keys, local Alpine/PRoot terminal for official CLIs,
experimental subscription login), but it is not the focus and is not yet
proven on physical devices. Background:
[TERMINAL-LOKAL.md](TERMINAL-LOKAL.md) and
[SUBSCRIPTION-LOGIN.md](SUBSCRIPTION-LOGIN.md).

- [ ] Verify the local terminal + official CLI sign-in on real arm64
      phones
- [ ] Native Android auth polish (Custom Tab / Clerk native SDK) for
      Google OAuth in the APK
- [ ] Signed release APK + Play Store listing
