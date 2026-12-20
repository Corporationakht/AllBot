# Changelog draft — AllBot 0.2.0 (belum dirilis)

> DRAFT untuk ditinjau pemilik. Belum ada tag, belum ada GitHub
> Release, dan dokumen ini tidak menerbitkan apa pun. Versi mengikuti
> `package.json` saat ini (`0.2.0`); belum pernah ada tag rilis di
> repo, jadi ini akan menjadi rilis bertag pertama bila disetujui.
> Isi dirangkum dari `CHANGELOG.md` (Unreleased + baseline 0.1.0),
> `docs/FEATURES.md`, dan riwayat commit sampai `9c40e5a`.
> Android tidak termasuk draft ini (jalur & versinya terpisah).

## [0.2.0] - UNRELEASED (draft)

AllBot is a self-hosted chat app for a team of AI bots. Each bot runs
on the official CLI of a provider you already subscribe to
(Claude Code, Codex, Antigravity, and more), signed in on your own
machine. There is no AllBot cloud and no AllBot account: your server,
your subscriptions, your data in plain files you can copy.

### Added

- **Default team of two bots** — Chief (plans, delegates sub-tasks,
  combines results) and Research (facts and sources) — plus
  **＋ Custom bot** with your own name, role, engine, model, and
  workspace. Chat opens on Chief.
- **Chief delegation**: mention a bot (`@Research …`), ask a
  research-style question, or let Chief route by role keywords.
  Delegation is rule-based (not an LLM planner), max 3 sub-tasks per
  message, and every delegated run spends that bot's provider quota.
- **Friendly sign-in with Clerk** (Google/email), verified
  server-side against the instance JWKS, with an optional email
  allowlist and authorized-parties check. A legacy shared token is
  still accepted; without either, AllBot runs in local/demo mode.
- **Shared memory** injected into every bot's prompt (manual entries,
  plain JSON on your server — do not store secrets in it).
- **Scheduled tasks** (daily/weekly/interval, server timezone,
  server must be running) with in-app notifications.
- **File/image attachments** (5 MB, images/PDF/text types): text is
  inlined into the prompt; binaries are passed as a workspace path
  for the bot's CLI to open if it supports that.
- **Voice input and spoken replies** via browser speech APIs
  (browser-dependent; Chrome recognition is processed by the browser
  vendor, not fully offline).
- **Group chat** moderated by Chief: members answer the original
  message in turn; they do not see each other's replies.
- **Action approvals** for messages that look sensitive
  (English/Indonesian keywords). This is a "did you mean it?" check,
  not a sandbox — see Known limitations.
- **History search** across bots (substring match, newest 500 entries
  per bot), **bot templates**, and a **usage/quota estimate** panel
  (local estimate from AllBot runs only; real provider quota cannot
  be read) with optional Chief auto-pick of a less-used engine.
- **Connectors**: GitHub, Telegram Bot, webhook, RSS/web fetch,
  Google (Gmail/Calendar/Drive, read-only scopes, your own OAuth
  client), WhatsApp Business, Zernio. Tokens are stored on your
  AllBot server; sensitive actions ask approval first.
- **Browser agent**: open a page, read text/links/forms, submit a
  form after approval, optional screenshot when Chromium/Chrome is
  installed locally. `/browse <url>` works in chat.
- **Computer control**: a fixed safe-command list (date, disk,
  memory, git status, list workspace, …), approval per run, audit
  log. Not arbitrary shell, no mouse/keyboard control.
- **Skills per bot**: built-in prompt packs, plus **install from any
  public GitHub repo** (`owner/repo`, repo URL, or
  `/tree/<branch>/<subfolder>`; multi-skill repos let you pick).
  Archives are validated (10 MB / 500 files / 2 MB per file, path
  traversal and links rejected), source + commit recorded under
  `skills-installed/`, scripts inside a skill are listed and need
  approval before enabling, and AllBot never runs them automatically.
  Skills are prompt packs, not sandboxed plugins — only install
  repos you trust.
- **Onboarding** on first open, **Web Push** (needs your own VAPID
  keys + HTTPS; otherwise notifications stay in-app), **backup
  export/import** (bots, chat, memory, schedules, groups, settings —
  connector tokens are never exported), and **per-bot engine
  fallback** with a fallback log.
- **Desktop scaffold** (`desktop/`): locked-down Electron shell
  (contextIsolation, no Node in the renderer, no preload) running
  the local server on `127.0.0.1`, with electron-builder config for
  Windows/macOS/Linux. Build-it-yourself; no signed installers yet,
  so unsigned builds will warn on Windows/macOS.
- **Installable PWA**: service worker caches only the app shell;
  `/api/` is never cached.
- **Release helper** (`scripts/release.mjs`): source tarball with
  secrets/user data excluded, SHA-256 checksum, notes drafted from
  git history; the app can check GitHub Releases for updates.
- Owner logo and per-bot icons; three-column desktop UI with
  light/dark themes; zero-dependency Node.js server
  (`npm start`, binds `127.0.0.1:8787` by default).

### Known limitations (honest list)

- **Single team**: every allowlisted user shares the same bots,
  memory, and history. No per-user rosters yet.
- **Sync means one server, many screens** (same Clerk account on
  phone + laptop). No peer-to-peer sync, no offline chat; provider
  CLI sign-ins live on the server machine.
- **Approvals are keyword-based** and can be bypassed by paraphrase;
  group chat and scheduled runs are not gated. The real boundary is
  each CLI's own permissions and your workspaces.
- **Bots are not sandboxed**: a bot's CLI runs as the OS user that
  runs AllBot, with the bot workspace as working directory only.
  Treat anyone who can call the AllBot API as the machine owner.
- **Never expose local/demo mode.** Before opening AllBot beyond
  `127.0.0.1`, enable Clerk **and** set `ALLBOT_ALLOWED_EMAILS`,
  and put it behind HTTPS. See `docs/SECURITY-AUDIT.md` for the
  current audit findings and their status.
- Usage numbers are estimates; delegation routing is keyword-based;
  whether an image attachment is actually "seen" depends on the
  engine CLI; Google/WhatsApp/Zernio connectors need your own
  accounts/keys; screenshots need a local Chromium/Chrome.
- Desktop builds are unsigned scaffolds; the Android app is a
  separate track and is not part of this release draft.

### Upgrade / install notes (draft)

- Requires Node.js ≥ 20 and at least one provider CLI installed and
  signed in on the server machine (or use the built-in mock engine
  to look around).
- No database migration: state stays in `config/` + `data/` plain
  files. Back up those folders before upgrading.
- Verify downloads with the published `.sha256` file
  (`sha256sum -c allbot-0.2.0.tar.gz.sha256`) once a release exists.

---

## Catatan untuk pemilik sebelum draft ini dipakai

- [ ] Putuskan nomor versi final (0.2.0 sesuai `package.json`, atau
      naikkan) dan samakan versi desktop (`desktop/package.json`
      masih `0.1.0`).
- [ ] `CHANGELOG.md` masih menyebut baseline 0.1.0 dengan
      "`package.json` is 0.1.0" — sudah tidak akurat; rapikan saat
      rilis benar-benar dibuat (di luar tugas draft ini).
- [ ] Item P0 di `docs/SECURITY-AUDIT.md` sebaiknya selesai sebelum
      pengumuman publik, atau keterbatasannya dinyatakan apa adanya
      seperti di bagian Known limitations di atas.
- [ ] Jangan buat tag/release dari draft ini tanpa persetujuan
      eksplisit pemilik.
