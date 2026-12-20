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

## Now — server/web

- [ ] Chief bot delegation: Ketua assigns subtasks to specialist bots
- [ ] Group chat: several bots in one thread
- [ ] Engine session resume (`--continue`-style flags) instead of history
      replay
- [ ] Per-bot memory files (about-me, project notes) injected into prompts
- [ ] File/image attachments in chat
- [ ] Scheduled jobs per bot (cron prompts, e.g. daily content draft)
- [ ] Voice notes in/out
- [ ] Multi-user with per-user bot rosters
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
