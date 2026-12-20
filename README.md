# AllBot 🤖

**One chat app for a team of AI bots — each powered by the AI subscription you already pay for.**

AllBot runs on your phone, and optionally on your own VPS. Every bot is a real agent driven through the
official CLI of its provider, signed in with *your* account: Claude Code,
Codex, Muse, Antigravity (Gemini), Copilot, Grok Build, Cursor, OpenCode,
Kimi, Amp, Kiro, Cline and more. Open one app on your phone, pick a bot, chat.

![status](https://img.shields.io/badge/status-MVP-blue) ![license](https://img.shields.io/badge/license-MIT-green) ![node](https://img.shields.io/badge/node-%3E%3D20-brightgreen)

## Why

You probably pay for several AI plans. Each lives in its own app, with its
own chat history and no shared context. AllBot puts them in one roster:

| Bot | Engine | Job |
|---|---|---|
| 🧭 Ketua (Chief) | Claude Code | Plans, delegates, decides next steps |
| 🎬 Konten (Content) | Claude Code | Scripts, hooks, captions, schedules |
| 🖥️ Server | Codex | VPS, services, disk, deployments |
| 🔎 Riset (Research) | Antigravity | Facts with sources |
| 💻 Coding | Codex | Code, reviews, tests |
| 🤖 Demo | Mock | Try the UI with no account at all |

Edit `config/allbot.config.json` to make your own team: name, emoji, engine,
role instructions, and a private working folder per bot.

## Quick start

```bash
git clone https://github.com/Corporationakht/AllBot.git
cd AllBot
cp config/allbot.config.example.json config/allbot.config.json
npm start            # http://127.0.0.1:8787
npm run check-engines
```

No dependencies. Node.js ≥ 20 stdlib only.

## Connect your subscriptions

Sign in once per engine, on the machine running AllBot, using each
provider's official CLI (browser OAuth or device code). AllBot never sees or
stores your credentials; it only runs the CLI headlessly. See
[docs/ENGINES.md](docs/ENGINES.md) for every supported AI, how its sign-in
works, and which ones need an API key instead.

**Android (0.4.0): local terminal on your own phone.** The APK bundles
PRoot and downloads an Alpine Linux rootfs on first setup, so the
*official* provider CLIs install and sign in **on the phone itself** —
friendly UI first: pick a provider in **🔑 Akun AI**, sign in with
Google/email on the provider's official site, and AllBot runs the CLI
login behind the scenes. No terminal typing needed; the terminal screen
is advanced/optional. Chat bridges to the local CLI headlessly. This is
the safer path, because the official CLI itself is what signs in and
runs. Details, download sizes and honest limits:
[docs/TERMINAL-LOKAL.md](docs/TERMINAL-LOKAL.md). The older subscription
OAuth login remains available as an experimental option with higher
suspension risk — read [docs/SUBSCRIPTION-LOGIN.md](docs/SUBSCRIPTION-LOGIN.md).

## Phone app

- **Web/PWA:** open the server URL on your phone, "Add to Home screen".
  Responsive chat UI: bot list, avatars, bubbles, light/dark theme.
- **Android APK:** proper native app in [`android/`](android/) (no WebView).
  Bots, history and settings live in SQLite on the phone; API keys are
  encrypted with Android KeyStore. Bots run **directly from the phone**:
  official provider CLIs in the local Alpine terminal, or your own API
  key (OpenAI-compatible, Anthropic, Gemini API, streaming); your own
  AllBot server stays optional. Every user uses their own phone, RAM,
  storage and accounts — nobody shares the project owner's VPS. Clerk sign-in opens the
  system browser. Build with `android/build-apk-manual.sh` (JDK 17 +
  Android SDK 34).

## Sign-in (Clerk)

AllBot uses [Clerk](https://clerk.com) for user sign-in: Google, GitHub,
email, and other providers you enable in the Clerk dashboard. The free
Hobby plan (50,000 monthly retained users, up to 3 social connections,
checked Dec 2026) is plenty for personal use. Set
`CLERK_PUBLISHABLE_KEY` plus an `ALLBOT_ALLOWED_EMAILS` allowlist so only
you can use your bots. Without Clerk, AllBot runs in local/demo mode with
a warning — fine on `127.0.0.1`, never expose it that way. The legacy
`ALLBOT_TOKEN` shared token still works as an alternative.
Full guide (Bahasa Indonesia): [docs/AUTH-CLERK.md](docs/AUTH-CLERK.md).

## Deploy on a VPS

See [deploy/](deploy/): a systemd unit and an install script. Bind stays on
`127.0.0.1` by default — put it behind your reverse proxy / tunnel, enable
Clerk sign-in with an email allowlist, and only then expose it.

## Safety

- CLIs are spawned **without a shell**; the prompt is a single argv entry.
- Per-bot working directory, hard timeout, output size cap.
- Clerk sign-in verified server-side (RS256/JWKS), optional email
  allowlist, legacy shared token (`ALLBOT_TOKEN`) still supported.
- Chat history is plain JSON in `data/history/` on your server.

## Docs

- [docs/ENGINES.md](docs/ENGINES.md) — every AI that can sign in, verified Dec 2026
- [docs/AUTH-CLERK.md](docs/AUTH-CLERK.md) — Clerk sign-in setup (Bahasa Indonesia)
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- [docs/ROADMAP.md](docs/ROADMAP.md)
- [README.id.md](README.id.md) — Bahasa Indonesia

## License

MIT © Ahmad Hirzi Ainul Amin
