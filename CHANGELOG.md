# Changelog

All notable changes to AllBot are documented here. The format is based
on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this
project uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html)
(1.0.0 is the first public release).

Release notes for a new version can be drafted from git history with
`node scripts/release.mjs --update-changelog` (see
[docs/DOWNLOAD.md](docs/DOWNLOAD.md)).

## [Unreleased]

## [1.0.1] - 2026-12-21

Windows assets and the source tarball are new in this release. The
Android APK, macOS, and Linux builds from 1.0.0 still apply.

### Added

- One-click install for AI CLIs that ship as official npm packages
  (Claude Code, Codex, Gemini CLI, Copilot, OpenCode). AI accounts shows
  an Install button per missing CLI; npm runs in the background and the
  row shows elapsed time and the latest npm line. Only the CLI you click
  is downloaded. Other engines link to their install docs. Needs Node.js.

### Removed

- Clerk sign-in, from the server, web UI, desktop app, and Android app.
  AllBot opens straight to your bots; each AI still signs in through its
  own official CLI. `CLERK_*`, `ALLBOT_ALLOWED_EMAILS`, and
  `ALLBOT_AUTHORIZED_PARTIES` are no longer read. `ALLBOT_TOKEN` stays
  as the guard for an exposed server.

### Fixed

- The server never started on Windows, so the desktop app and installers
  failed with "AllBot failed to start". The entry-point check compared a
  `file://` URL against a Windows path.
- On Windows, CLIs installed with npm (`codex.cmd`, `opencode.cmd`, …)
  showed as "not installed" and could not run. AllBot now reads the npm
  shim and starts the real program without a shell.
- JS, CSS, and JSON are served with `charset=utf-8`, so symbols and emoji
  no longer turn into garbled characters.
- The desktop app now reports a server that exits with code 0 instead of
  waiting silently for the health check to time out.

## [1.0.0] - 2026-12-21

First public release: Android APK, Windows/macOS/Linux desktop
installers, and source tarball on
[GitHub Releases](https://github.com/Corporationakht/AllBot/releases/tag/v1.0.0).
Windows/macOS installers are unsigned and the APK is debug-signed for
sideloading; see the release notes for honest limits.

### Added

- MCP management (🧩 MCP):
- Custom third-party providers (🔀 Providers): OpenAI-compatible
  presets (OpenRouter, 9router, FreeLLM, Ollama, LM Studio, Groq,
  DeepSeek, Together, custom), connection test + `/models` picker,
  per-bot provider/model, delegation + fallback support, streaming
  chat and tool calling. Keys stay local (0600), masked, excluded
  from backup. See [docs/PROVIDERS.md](docs/PROVIDERS.md).
 catalog/manual/import `mcpServers` JSON,
  connection test listing tools/resources/prompts, per-bot selection,
  and sync into each supported engine's official MCP config
  (Claude Code, Codex, Gemini/Antigravity, Copilot, Cursor, OpenCode,
  Qwen, Kimi, Cline, Kiro, Amp, Crush) preserving user config with
  backups. Local stdio servers need approval before running; imported
  servers start disabled. See [docs/MCP.md](docs/MCP.md).

- Android APK 1.0.0 is now **siap pakai**: the local terminal ships inside
  the APK (`android/make-rootfs.sh` builds the bundled rootfs asset:
  Alpine aarch64 + Node.js + Muse and Gemini CLI under Apache-2.0 +
  GitHub Copilot CLI unmodified under its bundled-redistribution grant).
  First launch extracts it locally with progress — no setup download —
  and bundled providers go straight to the official Google/email/device
  login. Claude Code, Antigravity, Grok, and Muse have no redistribution
  grant, so they stay one-tap official downloads (see
  `android/licenses/NOTICE.md`). Default bots remain Chief + Research
  with a ＋ Custom bot button; a successful login auto-points them at
  that CLI.

- Install skills from GitHub: paste `owner/repo` or a repo/subfolder URL
  in the 🎒 Skills dialog, pick from multi-skill repos, update/remove
  installed skills. Archives are validated (size/file limits, no path
  traversal, no links), source + commit are recorded in
  `skills-installed/` (git-ignored), and scripts inside a skill are
  never run automatically — enabling such a skill needs approval.

- Desktop scaffold in `desktop/`: a locked-down Electron shell
  (contextIsolation, no Node in the renderer, no preload) that runs
  the local AllBot server on `127.0.0.1` and opens it in a window.
  electron-builder config for Windows (NSIS + portable), macOS
  (dmg + zip) and Linux (AppImage + deb). Build-it-yourself for now —
  no signed installers yet. See [docs/DESKTOP.md](docs/DESKTOP.md).
- PWA installability: `public/sw.js` service worker (app-shell cache
  only, `/api/` is never cached) and a completed
  `public/manifest.webmanifest` (id/scope/lang/categories, theme color
  aligned with the UI). Registration snippet still needs wiring into
  the page — see [docs/DOWNLOAD.md](docs/DOWNLOAD.md).
- Release helper `scripts/release.mjs`: source tarball via the system
  `tar` (secrets and user data excluded), SHA-256 checksum file, and
  release notes drafted from `git log`. Supports `--dry-run`.
- Download guide [docs/DOWNLOAD.md](docs/DOWNLOAD.md) and desktop
  guide [docs/DESKTOP.md](docs/DESKTOP.md).

## [0.1.0]

Pre-release baseline summarised for history; first tagged public
release is 1.0.0 above.

### Added

- One chat UI for a team of AI bots, each pinned to a provider's
  official CLI (Claude Code, Codex, Antigravity, …) signed in with
  your own subscription, running locally on your own device.
- Default team of exactly two bots — **Chief** (plans, delegates,
  combines) and **Research** (facts and sources) — plus ＋ Custom bot.
- Friendly sign-in with Clerk (Google / email), verified server-side,
  with an optional email allowlist; local/demo mode when Clerk is not
  configured.
- Shared memory, scheduled tasks + notifications, file/image
  attachments with authenticated download, voice input and spoken
  replies (browser speech APIs), group chat moderated by Chief,
  keyword-based action approvals, history search, phone ↔ laptop sync
  via your own server, bot templates, and a usage/quota estimate with
  Chief auto-pick. Honest limits per feature:
  [docs/FEATURES.md](docs/FEATURES.md).
- Zero-dependency Node.js ≥ 20 server (`npm start`, binds
  `127.0.0.1:8787` by default) and responsive web/PWA UI with
  light/dark themes.
- Android app under `android/` (separate from the desktop scaffold).
