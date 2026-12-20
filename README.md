<div align="center">

**Download v1.0.0:** [GitHub Release](https://github.com/Corporationakht/AllBot/releases/tag/v1.0.0) — Android APK, Windows, macOS, Linux, source tarball, SHA-256 checksums.
<img src="public/icons/icon-192.png" width="96" height="96" alt="AllBot logo">

# AllBot

**One chat app for a team of AI bots — each powered by the AI subscription you already pay for.**

Sign in the friendly way (Google / email). Behind the scenes, each provider's
**official CLI** signs in and runs **locally on your own device**.
AllBot is just the bridge and the chat UI — everything stays local, and every
user brings their own accounts, RAM, and storage.

[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![Node.js ≥ 20](https://img.shields.io/badge/node-%E2%89%A520-brightgreen.svg)](https://nodejs.org)
[![Zero dependencies](https://img.shields.io/badge/dependencies-0-blue.svg)](package.json)
[![Status: beta](https://img.shields.io/badge/status-beta-orange.svg)](#roadmap)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-6d4aff.svg)](CONTRIBUTING.md)

**English** · [Bahasa Indonesia](README.id.md)

<img src="docs/assets/allbot-ui.svg" width="920" alt="AllBot desktop UI: Chief and Research bots, feature buttons, chat, and AI accounts / notifications / usage / sync panels (light theme)">

<sub>Desktop UI mock — Chief + Research roster, feature buttons, chat, and accounts/notifications/usage/sync panels (light theme; dark theme included). Logo and per-bot icons: owner-supplied gradient chat-bubble artwork (masters in `brand/`).</sub>

</div>

---

## Why AllBot?

You probably pay for several AI plans — Claude, ChatGPT, Gemini, Copilot…
Each one lives in its own app, with its own history and no shared context.
AllBot puts them in **one roster of bots**, each with a name, a role, and its
own workspace folder:

| Bot | Engine | Job |
|---|---|---|
| <img src="public/bots/chief.png" width="28" height="28" alt=""> **Chief** | Claude Code | Default chat; plans, delegates to other bots, combines results |
| <img src="public/bots/research.png" width="28" height="28" alt=""> **Research** | Antigravity | Facts, sources, checking claims |

AllBot starts with only **Chief** and **Research**, and chat opens on Chief. Use **＋ Custom bot** under the bot list to add your own bots (name, task, engine, model, workspace). Chief delegates suitable sub-tasks to Research/custom bots and combines the results.

## Features

- 🤖 **A team, not a tab bar** — many named bots, each pinned to an engine
  (provider CLI), a role prompt, and its own workspace and chat history.
- 🔑 **Your subscriptions, officially** — bots run through each provider's
  official CLI, signed in with *your* account. AllBot never sees, copies, or
  proxies your credentials.
- 💬 **Real chat UI** — responsive web app / PWA with bot list, avatars,
  bubbles, streaming replies, and light/dark themes. Add it to your phone's
  home screen.
- 🔐 **Friendly sign-in** — [Clerk](https://clerk.com) login (Google, GitHub,
  email…) verified server-side, with an optional email allowlist so only you
  can use your bots.
- 🏠 **Local-first & self-hosted** — runs on your laptop, home server, or your
  own VPS. History is plain JSON on your disk. No AllBot cloud, no telemetry,
  nobody else's server in the loop.
- 🪶 **Zero dependencies** — Node.js ≥ 20 standard library only, for both the
  server and the UI. `git clone`, `npm start`, done.
- 🛡️ **Safe by construction** — CLIs are spawned **without a shell** (the
  prompt is a single argv entry), with a per-bot working directory, a hard
  timeout, and an output size cap.
- 🧠 **Shared memory** — save facts/preferences once; every bot (Chief,
  Research, custom, group, scheduled) reads them in its prompt.
- ⏰ **Scheduled tasks + notifications** — daily / weekly / interval prompts
  per bot; results land in that bot's chat and the 🔔 notifications panel.
- 📎 **File & image attachments** — upload to a bot's workspace and attach
  to your message (text files are read inline; images/PDFs are opened by
  the bot's CLI when it supports that), plus a per-bot file list/download.
- 🎤 **Voice in, voice out** — browser dictation into the composer and
  optional spoken replies (browser speech APIs; Chrome/Edge for input).
- 👥 **Group chat** — several bots in one room, Chief moderating, each
  answering in turn with its own angle.
- ✅ **Action approvals** — messages that look like send/post/delete/pay/
  deploy pause for your explicit approve/reject before anything runs.
- 🔍 **History search** — search message text across all bots at once.
- 🧩 **Bot templates** — one-click Konten, Server, Riset Mendalam, Coding,
  Penulis, and Data bots (name + role + engine preset).
- 📊 **Usage & quota estimate** — runs and estimated tokens per engine,
  with optional Chief auto-pick of a freer engine over a quota you set.
  (Local estimate only — AllBot can't read provider subscription quotas.)
- 🔄 **Phone ↔ laptop sync** — same Clerk account + your own server =
  same bots, history, memory, and schedules on every screen.
- 🔌 **Connectors** — GitHub, Telegram bot, webhook, RSS/web fetch,
  Google Gmail/Calendar/Drive (OAuth), WhatsApp Business, Zernio. Tokens
  stay on your server; sensitive actions ask approval. In chat:
  `/connector github me`. See [docs/CONNECTORS.md](docs/CONNECTORS.md).
- 🌐 **Browser agent** — open a URL, read text/links/forms, screenshot when
  Chromium is installed, submit simple forms with approval. In chat:
  `/browse https://…`. See [docs/BROWSER-AGENT.md](docs/BROWSER-AGENT.md).
- 🖥️ **Computer control (safe list)** — date/disk/memory/git-status style
  commands only, approval every run, audit log. No arbitrary shell.
  See [docs/COMPUTER-CONTROL.md](docs/COMPUTER-CONTROL.md).
- 🎒 **Skills** — folder skills (`SKILL.md` + `skill.json`): Konten, Saham,
  Server, Coding, Riset. **Install more from any public GitHub repo** in the
  🎒 Skills dialog (paste `owner/repo` or a repo/subfolder URL; pick from
  multi-skill repos, update/remove anytime). Scripts inside a skill are
  never run automatically and need approval before enabling.
- 👋 **Onboarding** — first open guides sign-in, connecting AI accounts,
  and picking a template.
- 🔔 **Push notifications** — Web Push when VAPID keys are configured,
  in-app notifications always.
- 💾 **Backup export/import** — bots, chat, memory, schedules, groups,
  settings as one JSON file. **Tokens are never exported.**
- ↪️ **Engine fallback** — per-bot fallback engine order; on error/quota
  AllBot retries the next engine and logs the switch.
- 💻 **Desktop app scaffold** — Electron wrapper for Windows/Mac/Linux in
  `desktop/`, plus installable PWA. See [docs/DESKTOP.md](docs/DESKTOP.md).
- ⬇️ **Releases**
- 🧩 **MCP management**
- 🔀 **Custom providers** — many OpenAI-compatible endpoints (OpenRouter, 9router, FreeLLM, Ollama, LM Studio, Groq, DeepSeek, custom): test connection, load `/models`, pick provider+model per bot, Chief delegation/fallback included, streaming + tool calling, keys local and masked. See [docs/PROVIDERS.md](docs/PROVIDERS.md). — add MCP servers once (catalog, manual stdio/HTTP/SSE, or import `mcpServers` JSON), test tools/resources/prompts, pick per bot, and AllBot syncs the official config for Claude Code, Codex, Gemini/Antigravity, Copilot, Cursor, OpenCode, Qwen, Kimi, Cline and more — preserving your config with backups, local commands only after approval. See [docs/MCP.md](docs/MCP.md). — download page, release script with checksums, changelog,
  in-app update check against GitHub Releases.
  See [docs/DOWNLOAD.md](docs/DOWNLOAD.md).
- 🎙️ **Live voice** — hands-free talk with a bot: streaming spoken replies,
  pause/resume, and barge-in (just start talking to interrupt). Browser
  speech APIs; clear fallback where unsupported.
- 🖥️ **Screen share** — send a screen frame to a bot with your consent;
  Chief can request a screenshot, you approve first, everything is audit-logged.
- 🔐 **Encrypted sync** — passphrase-encrypted backup (PBKDF2 → AES-GCM in
  your browser); the server stores ciphertext only.
- 🔌 **Public API + webhooks** — scoped `abt_…` tokens for
  `/api/v1/bots|chat|tasks` ([OpenAPI](docs/openapi.yaml)) and HMAC-signed
  outbound webhooks.
- 🧩 **Plugin SDK** — connector/skill templates, validator, and runnable
  examples in [`sdk/`](sdk/README.md).
- 📈 **Local analytics** — SVG charts of runs/est. tokens by bot, engine,
  kind, and day, with CSV export. Estimate only.
- ♿ **Accessible + light** — keyboard focus, ARIA, contrast, reduced
  motion, lazy-loaded feature panels (~33 KB gzip initial page).
- 🧪 **Try before you connect** — a built-in mock bot lets you explore the UI
  with no account, and `npm run check-engines` shows which CLIs are installed
  and signed in.

Full tour with honest limits per feature: **[docs/FEATURES.md](docs/FEATURES.md)**.

## How it works

```mermaid
flowchart LR
    U["👤 You<br/>sign in with Google / email (Clerk)"] --> UI["💬 AllBot chat UI<br/>web / PWA"]
    UI --> S["🌉 AllBot server<br/>bridge only — no credentials"]
    S --> C1["claude -p …<br/>official Claude Code CLI"]
    S --> C2["codex exec …<br/>official Muse"]
    S --> C3["agy -p … · copilot -p … · …<br/>other official CLIs"]
    C1 --> A1["Your Claude account"]
    C2 --> A2["Your ChatGPT account"]
    C3 --> A3["Your other accounts"]
```

1. **You sign in the friendly way.** AllBot's own login is Clerk — Google,
   GitHub, or email, whatever you enable. No terminal typing to get in.
2. **The official CLI does the real work.** When you send a message, AllBot
   runs the provider's official CLI headlessly on the same machine
   (`claude -p "…"`, `codex exec "…"`, `agy -p "…"`, …). That CLI is already
   signed in with your subscription, exactly as the provider intended.
3. **AllBot is only the bridge + chat UI.** It builds the prompt (bot role +
   recent history + your message), streams the reply back into the bubble,
   and saves history locally. It never reads or stores provider tokens.
4. **Everything is local, per user.** The server runs on *your* device or
   *your* VPS, using *your* accounts, RAM, and storage. If a friend installs
   AllBot, they sign in with their own accounts on their own machine — the
   project owner's server is never shared with anyone.

> **Honest note:** a consumer subscription (Claude Pro, ChatGPT Plus, Gemini
> Advanced…) is not an API key. The supported way to use it from your own
> machine is the provider's official CLI — which is exactly what AllBot
> drives. See [Subscription risk](#️-subscription-risk-read-this) below.

## Providers

AllBot ships an engine registry of 20 engines. Full sign-in instructions,
headless commands, and vendor doc links: **[docs/ENGINES.md](docs/ENGINES.md)**
(verified Dec 2026).

| Sign-in type | Engines |
|---|---|
| **Subscription** (official CLI login) | Claude Code (Anthropic) · Muse (OpenAI) · Meta Muse · Antigravity CLI (Google) · Muse · Grok Build (xAI) · Cursor Agent · OpenCode · Qwen Code · Kimi Code · Amp · Kiro CLI · Cline CLI |
| **API key** (your own key) | Gemini CLI · Crush · Goose · Aider · any OpenAI-compatible API |
| **Local / built-in** (no account) | Ollama · Mock (demo/testing) |

> ⚠️ API keys in the environment usually **override** subscription sign-in in
> these CLIs (e.g. `ANTHROPIC_API_KEY` beats your Claude login in `-p` mode).
> Unset keys you don't mean to bill.

## Quick start (server / web)

Requirements: **Node.js ≥ 20**. That's it — no `npm install`, no build step.

```bash
git clone https://github.com/Corporationakht/AllBot.git
cd AllBot
cp config/allbot.config.example.json config/allbot.config.json
npm start                 # → http://127.0.0.1:8787
```

Open the URL, pick the **Demo** bot, and chat — no account needed. Then
connect your real subscriptions:

```bash
npm run check-engines     # which CLIs are installed / signed in?
npm test                  # run the test suite
```

### Connect your subscriptions

Sign in **once per engine, on the machine running AllBot**, using each
provider's official CLI (browser OAuth or device code):

```bash
claude          # Claude Pro/Max (on a server: claude setup-token)
codex login     # ChatGPT plan (or: codex login --device-auth)
agy             # Continue with Google (SSH: agy login --no-browser)
copilot         # then /login with your GitHub Copilot account
```

Headless runs reuse that cached sign-in. Details for every provider:
[docs/ENGINES.md](docs/ENGINES.md).

### Configuration

Your bot team lives in `config/allbot.config.json`:

```jsonc
{
  "bots": [
    {
      "id": "chief",
      "name": "Chief",
      "emoji": "🧭",
      "engine": "claude-code",          // any engine id from docs/ENGINES.md
      "role": "You are the chief of staff. Break goals into tasks…"
    }
    // …add as many bots as you like
  ],
  "timeoutMs": 300000,                  // hard timeout per reply
  "maxOutputBytes": 1048576             // output size cap
}
```

Server settings come from environment variables — see
[`.env.example`](.env.example) (`HOST`, `PORT`, Clerk keys, allowlist, …).
The server binds to `127.0.0.1:8787` by default.

### Sign-in with Clerk (recommended before exposing)

AllBot uses [Clerk](https://clerk.com) for user sign-in: Google, GitHub,
email, and other providers you enable in the Clerk dashboard. The free Hobby
plan (50,000 monthly retained users, up to 3 social connections — checked
Dec 2026) is plenty for personal use.

```bash
CLERK_PUBLISHABLE_KEY=pk_…                 # from Clerk Dashboard → API keys
ALLBOT_ALLOWED_EMAILS=you@example.com      # only these emails may use your bots
npm start
```

Sessions are verified server-side (RS256 against Clerk's JWKS, issuer /
expiry / authorized-party checks, optional email allowlist). Without Clerk,
AllBot runs in a local/demo mode with a loud warning — fine on `127.0.0.1`,
**never expose it that way**. The legacy `ALLBOT_TOKEN` shared token still
works as an alternative. Full guide (Bahasa Indonesia):
[docs/AUTH-CLERK.md](docs/AUTH-CLERK.md).

### Deploy on your own VPS

[`deploy/`](deploy/) contains a systemd unit and an install script for
Ubuntu. Keep the bind on `127.0.0.1`, put it behind your reverse proxy or
tunnel with HTTPS, enable Clerk sign-in + email allowlist, and only then
expose it. Sign in to each engine CLI as the service user afterwards
(device-code / `--no-browser` flows where available).

### Use it on your phone

- **Web / PWA (recommended today):** open your server URL on your phone and
  choose "Add to Home screen". You get the full chat UI, streaming included.
  Sign in with the same Clerk account as on your laptop and everything
  syncs — bots, history, memory, schedules — because it all lives on your
  one server (the 🔄 Sync panel shows devices seen). Provider CLI sign-ins
  stay on the server machine, where the bots actually run.
- **Android app — 🧪 experimental / beta:** a native APK (no WebView) is in
  [`android/`](android/). Since 1.0.0 it is ready to use: the local
  terminal (Alpine + Node + the CLIs whose licenses allow bundling —
  Codex, Gemini CLI, Copilot) ships inside the APK, so install goes
  straight to the official Google/email login with no setup download;
  Claude Code/Antigravity/Grok/Muse stay one-tap official downloads
  (no redistribution grant). It can also use your own API keys or talk
  to your own
  AllBot server. It's still maturing — expect rough edges, and read the
  honest limits in [docs/TERMINAL-LOKAL.md](docs/TERMINAL-LOKAL.md) before
  relying on it. The server/web path above is the stable one.

## Security & privacy

- **Credentials stay in the official CLIs.** AllBot never reads, copies, or
  proxies provider tokens, passwords, or cookies.
- **No shell, ever.** Engine CLIs are spawned directly; your prompt is one
  argv entry, so chat text cannot inject shell commands.
- **Isolation per bot.** Each bot gets its own workspace folder and history
  file; combine with OS users/containers if you want hard isolation.
- **Guardrails.** Hard timeout and output cap on every run; default bind is
  localhost-only.
- **Your data stays yours.** Chat history is plain JSON in `data/history/`,
  and memory/schedules/groups/approvals/usage in `data/allbot-store.json`,
  on your machine. No analytics, no telemetry, no third-party calls except
  Clerk (sign-in) and the providers you connected.
- **Access control.** Clerk sign-in verified server-side + optional email
  allowlist; legacy shared token (`ALLBOT_TOKEN`) still supported.

## ⚠️ Subscription risk (read this)

AllBot's main path — driving each provider's **official CLI** on your own
machine, signed in with your own account — is the way those tools are meant
to be used. Even so, be aware:

- Providers set the rules for their plans (rate limits, fair use, automation
  policies) and can change them. Heavy automated use of a consumer plan can
  get throttled or flagged; you are responsible for staying within each
  provider's terms.
- The **experimental** in-app subscription OAuth login (Android beta) reuses
  the public `client_id` of official CLIs. No provider officially offers
  third-party apps that path, and some — notably Anthropic since 2026 —
  actively enforce against subscription tokens in third-party tools.
  **Accounts can be restricted or suspended.** It is opt-in, clearly warned
  in-app, and **not** the recommended path. Read
  [docs/SUBSCRIPTION-LOGIN.md](docs/SUBSCRIPTION-LOGIN.md) before touching it.
- The safe, official options remain: **official CLI on your own machine**
  (this README's path) or **your own API key**.

AllBot is an independent open-source project, not affiliated with Anthropic,
OpenAI, Google, Meta, GitHub, xAI, or any other provider. All product names
belong to their owners.

## Roadmap

- [x] MVP: bot roster, streaming chat, engine registry, history, PWA UI
- [x] Clerk sign-in (Google/GitHub/email) + email allowlist
- [x] Chief-bot delegation: Chief assigns subtasks to Research/custom bots
- [x] Shared memory injected into every bot's prompt
- [x] Group chat: several bots in one room, Chief moderating
- [x] Scheduled tasks per bot (daily/weekly/interval) + notifications
- [x] File/image attachments + per-bot file download
- [x] Voice input + spoken replies (browser speech APIs)
- [x] Action approvals for sensitive requests (send/post/delete/pay…)
- [x] History search across bots, bot templates
- [x] Phone ↔ laptop sync via Clerk + your own server
- [x] Usage/quota estimate + Chief auto-pick of a freer engine
- [x] Connectors, browser agent, safe computer control, skills
- [x] Onboarding, Web Push, backup export/import, engine fallback
- [x] Desktop (Electron) scaffold + installable PWA, release tooling
- [ ] Engine session resume instead of history replay
- [ ] Multi-user with per-user bot rosters
- [ ] One-command VPS installer with tunnel + HTTPS
- [x] Android APK in the v1.0.0 GitHub Release (debug-signed sideload; store signing still pending)

Full list: [docs/ROADMAP.md](docs/ROADMAP.md).

## Documentation

| Doc | What's inside |
|---|---|
| [docs/FEATURES.md](docs/FEATURES.md) | Every feature, how it works, honest limits |
| [docs/ENGINES.md](docs/ENGINES.md) | Every AI you can sign in to, how, and vendor links |
| [docs/AUTH-CLERK.md](docs/AUTH-CLERK.md) | Clerk sign-in setup (Bahasa Indonesia) |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | How the server, runner, and auth fit together |
| [docs/TERMINAL-LOKAL.md](docs/TERMINAL-LOKAL.md) | 🧪 Android beta: local terminal on your phone |
| [docs/SUBSCRIPTION-LOGIN.md](docs/SUBSCRIPTION-LOGIN.md) | ⚠️ Experimental subscription OAuth + risks |
| [docs/MARKETPLACE.md](docs/MARKETPLACE.md) | Marketplace: curated skills/connectors, one-click install |
| [docs/TEAM.md](docs/TEAM.md) | Team roles, invites, shared/private bots |
| [docs/I18N.md](docs/I18N.md) | UI languages (id/en/es/ja) |
| [docs/DEVICE-TESTING.md](docs/DEVICE-TESTING.md) | Device test matrix + smoke scripts |
| [docs/SECURITY-AUDIT.md](docs/SECURITY-AUDIT.md) | Security audit + fixes applied |
| [docs/ROADMAP.md](docs/ROADMAP.md) | What's done, what's next |
| [README.id.md](README.id.md) | This README in Bahasa Indonesia |

## Contributing

Contributions are welcome — especially new engines. Add the engine to
`src/engines.mjs` with its official headless command and sign-in method, and
document it in `docs/ENGINES.md` with a link to the vendor docs. **Official
CLIs/APIs only — no token scraping.** Keep the server Node-stdlib-only and
the UI dependency-free, make `npm test` pass, and keep PRs small and focused.
See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE) © Ahmad Hirzi Ainul Amin
