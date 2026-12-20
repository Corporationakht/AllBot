# AllBot 🤖

**One chat app for a team of AI bots — each powered by the AI subscription you already pay for.**

AllBot runs on your own VPS. Every bot is a real agent driven through the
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

## Phone app

- **Web/PWA:** open the server URL on your phone, "Add to Home screen".
  Responsive chat UI: bot list, avatars, bubbles, light/dark theme.
- **Android APK:** native shell in [`android/`](android/) showing the same
  UI; build with `android/build-apk.sh` (JDK 17 + Android SDK).

## Deploy on a VPS

See [deploy/](deploy/): a systemd unit and an install script. Bind stays on
`127.0.0.1` by default — put it behind your reverse proxy / tunnel and set
`ALLBOT_TOKEN` so only you can use it.

## Safety

- CLIs are spawned **without a shell**; the prompt is a single argv entry.
- Per-bot working directory, hard timeout, output size cap.
- Optional shared token (`ALLBOT_TOKEN`) for every API call.
- Chat history is plain JSON in `data/history/` on your server.

## Docs

- [docs/ENGINES.md](docs/ENGINES.md) — every AI that can sign in, verified Dec 2026
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- [docs/ROADMAP.md](docs/ROADMAP.md)
- [README.id.md](README.id.md) — Bahasa Indonesia

## License

MIT © Ahmad Hirzi Ainul Amin
