# Features

What AllBot can do today, how each feature works, and — honestly — where
each one stops. Everything here runs on **your own AllBot server** (laptop,
home server, or your VPS) and your own provider accounts. There is no
AllBot cloud.

| Feature | Where in the UI | Status |
|---|---|---|
| Chief + Research default team, ＋ Custom bot | Left sidebar | ✅ |
| Chief delegation to Research / custom bots | Chat with Chief | ✅ |
| Shared memory for all bots | 🧠 Memory | ✅ |
| Scheduled tasks + notifications | ⏰ Schedules, 🔔 panel | ✅ |
| File / image attachments + download | 📎 in composer, 📎 Bot files panel | ✅ |
| Voice input + spoken replies (browser) | 🎤 / 🔊 in composer | ✅ browser-dependent |
| Group chat with Chief as moderator | 👥 Group chat | ✅ |
| Action approvals for sensitive requests | ✅ Approvals | ✅ keyword-based |
| History search across bots | 🔍 Search history | ✅ |
| Phone ↔ laptop sync (Clerk + your server) | 🔄 Sync panel | ✅ same-server |
| Bot templates | 🧩 Templates | ✅ |
| Usage / quota estimate + Chief auto-pick | 📊 Usage & quota panel | ✅ estimate only |
| Connectors (GitHub/Telegram/webhook/RSS/Google/WhatsApp/Zernio) | 🔌 Connectors | ✅ token/OAuth, approval for sensitive |
| Browser agent (open/read/form/screenshot) | 🌐 Browser, `/browse` | ✅ screenshot needs Chromium |
| Computer control safe list + audit | 🖥️ Computer, `/computer` | ✅ approval every run |
| Skills per bot | 🎒 Skills | ✅ built-in + install from GitHub |
| Onboarding | first open | ✅ |
| Web Push + in-app notifications | 💾 Backup & push | ✅ push needs VAPID |
| Backup export/import (no tokens) | 💾 Backup & push | ✅ |
| Engine fallback per bot | bot settings | ✅ logged |
| Desktop Electron scaffold + PWA | `desktop/` | 🧪 scaffold, build on each OS |
| Release script + update check | 💾 Backup & push, `scripts/release.mjs` | ✅ |

## The default team: Chief + Research

AllBot starts with exactly two bots, and chat opens on **Chief**:

| Bot | Default engine | Job |
|---|---|---|
| 🧭 **Chief** | Claude Code | Your main chat. Plans, delegates sub-tasks, combines results |
| 🔎 **Research** | Antigravity | Facts, sources, checking claims |

**＋ Custom bot** (under the bot list) adds your own bots: name, emoji,
task/instructions, engine, optional model, and workspace folder. Each bot
keeps its own history (`data/history/<bot>.json`) and workspace. Engines
can be swapped later in bot settings (⚙️).

### Chief delegation

Talk to Chief and it hands suitable sub-tasks to Research and your custom
bots, runs them **in parallel on their own engines**, then combines the
reports into one Chief answer that credits each bot and flags failures.
Delegation progress is shown in the chat, and each delegated task/result is
also saved into that bot's own history.

Chief delegates when:

- you mention a bot directly — `@Research …`, "ask Research to …",
  "minta Research …", "tanya Research …";
- the request looks like research/fact-checking (keywords such as
  *research, riset, fakta, sumber, terbaru, harga, bandingkan…*) → Research;
- a custom bot's name/role clearly matches the request (≥ 2 shared
  meaningful words).

**Honest limits**

- Delegation routing is **rule-based keyword matching**, not an LLM planner.
  It can miss a sub-task or delegate when you didn't want it. Naming the
  bot (`@Research`) is the reliable way to force it.
- At most **3 sub-tasks** per Chief message; delegated bots never delegate
  further (no loops).
- Delegated bots get the task **without their chat history** — only their
  role, the task text, shared memory, and any attachment text.
- Every delegated run spends that bot's provider quota, plus Chief's own
  synthesis run.

## Shared memory 🧠

**🧠 Memory** in the sidebar stores short facts/preferences
("User prefers short Indonesian replies"). Every bot receives the whole
memory list in its prompt — direct chats, Chief delegation, group chat,
and scheduled runs — so you teach the team once instead of repeating
yourself per bot. Entries can be added, edited, and deleted in the dialog.

**Honest limits**

- Memory is **manual**: you (or a bot's suggestion that you paste in) add
  entries. AllBot does not auto-extract memories from conversations yet.
- The **entire list is injected into every prompt**, so a long memory costs
  tokens on every run and can distract bots. Keep entries short.
- No per-bot scoping and no semantic search — every bot sees everything.
  Remember that memory text is sent to whichever provider CLI runs, so
  don't store secrets in it.
- Stored as plain JSON in `data/allbot-store.json` on your server.

## Scheduled tasks + notifications ⏰ 🔔

**⏰ Schedules** runs a prompt to a chosen bot automatically:

- **Daily** at a time, **weekly** at a time, or every **N minutes**
  (interval).
- **Run now**, **Pause/Resume**, and **Delete** per schedule.
- The result is appended to that bot's chat history (marked
  `[Scheduled]`) and posted to the **🔔 Notifications** panel
  (mark-all-read included). Failures notify too.

**Honest limits**

- Your AllBot server must be **running** for schedules to fire. It checks
  every 30 seconds, in the **server's local timezone**. A run missed while
  the server was off fires once when the server is back — missed
  occurrences are not replayed one by one.
- Notifications are **in-app**. A browser notification pops only if you
  already granted notification permission *and* the AllBot page is open
  (it polls every 30 s). There is no push to a closed phone app yet.
- Weekly schedules have a weekday picker in the form.
- Scheduled prompts run **without the approval gate** (see below) — don't
  schedule "delete/post/pay" prompts you wouldn't want run unattended.
- Only the newest 100 notifications are kept.

## File / image attachments + download 📎

The 📎 button in the composer uploads a file to the current bot's workspace
(`<workspace>/uploads/`), attaches it to your next message, and the
**📎 Bot files** panel lists the bot's files with **Download** links.

- Allowed types: images (`png`, `jpg`, `jpeg`, `gif`, `webp`), `pdf`,
  `txt`, `md`, `csv`, `json`. Max **5 MB** per file.
- Text files (`txt`/`md`/`csv`/`json`) are inlined into the prompt
  (first 8,000 characters), so every engine can read them.
- Images/PDFs/other binaries: AllBot passes the **file path** in the
  prompt and the bot's CLI opens it with its own tools **if that engine
  supports it** (e.g. a vision-capable CLI reading an image from disk).

**Honest limits**

- Whether an image is actually "seen" depends on the engine CLI — AllBot
  does not do OCR/vision itself, and the mock bot can't read files at all.
- The UI attaches **one file at a time** (you can attach several in a row;
  the server accepts up to 5 per message). Uploading the same filename
  again overwrites it. There is no delete button for bot files yet.
- Downloads go through the authenticated API, so Clerk/token mode works.

## Voice input + spoken replies 🎤 🔊

Both use your **browser's** built-in speech APIs — no AllBot server
processing, no extra account:

- **🎤 Voice input** dictates into the message box (language follows your
  browser language). Review the text, then send as usual.
- **🔊 Speak replies** toggles text-to-speech: each finished bot reply is
  read aloud with a voice from your device/browser. Toggle off to stop.

**Honest limits**

- Voice input needs a browser with `SpeechRecognition` (Chrome/Edge work;
  Firefox and some Safari versions don't — AllBot tells you if it's
  unsupported). In Chrome, recognition audio is processed by the browser
  vendor's service, so it is **not** fully offline/private.
- This is dictation, not voice notes: audio is never recorded, stored, or
  sent to the bots. TTS speaks the whole final reply at once (not
  sentence-by-sentence while streaming), and voice quality/language
  coverage depend on your device.

## Group chat 👥

**👥 Group chat** creates a room with 2+ bots. **Chief moderates** (or the
first member if Chief isn't in the room): each member answers **in turn**,
in the order listed, adding its own angle. Group messages are saved and
reopen with the room.

**Honest limits**

- Bots answer the **original message only** — they don't see each other's
  group replies, so this is parallel opinions, not a debate. For a combined
  answer, ask Chief in normal chat (delegation) instead.
- Answers run sequentially, so a group of N bots takes roughly N runs and
  spends N quotas per message.
- No attachments, approvals, or voice in the group dialog yet, and no
  delete-group button. Group messages are not covered by history search.

## Action approvals ✅

When your message to a bot looks like a sensitive action — keywords in
English/Indonesian such as *send, kirim, post, posting, publish, email,
hapus, delete, remove, bayar, pay, transfer, restart, deploy* — AllBot
**pauses before running anything** and asks you in **✅ Approvals**
(pending count shown in the sidebar). **Approve & run** re-sends the
message; **Reject** cancels it. The decision is recorded.

**Honest limits**

- This is a **keyword heuristic on your message**, not a sandbox. It has
  false positives ("explain how to delete a file" also pauses) and false
  negatives (paraphrases, other languages, or a bot deciding on its own
  mid-run to do something sensitive). Group-chat and scheduled runs are
  not gated.
- The real safety boundary remains each engine CLI's own permissions and
  your bot workspaces — keep those tight (see
  [ARCHITECTURE.md](ARCHITECTURE.md)). Approvals are a "did you mean it?"
  check, not a guarantee.

## History search 🔍

**🔍 Search history** searches message text across **all bots'** histories,
newest first (up to 100 matches), showing which bot and who said it.

**Honest limits**

- Plain case-insensitive **substring** match — no fuzzy or semantic search.
- Searches per-bot chat history only (group messages and memory aren't
  included), and each bot's history keeps the newest 500 entries.

## Phone ↔ laptop sync 🔄

Sync works the self-hosted way: **one AllBot server, many screens.**
Run AllBot on your VPS/home server, sign in with the **same Clerk account**
on phone and laptop, and both see the same bots, histories, memory,
schedules, groups, and files — because they all live on that server.
The **🔄 Sync** panel shows the auth mode, bot count, and devices seen
recently (each browser sends a lightweight "Phone"/"Laptop" heartbeat).

**Honest limits**

- This is **not** peer-to-peer sync between two local installs, and there
  is no offline mode or conflict resolution — if the server is unreachable,
  the UI can't chat.
- Provider CLI sign-ins live **on the server machine** (that's where bots
  run); your phone/laptop don't need the CLIs, but the server does.
- Before exposing your server to your phone, enable Clerk + the email
  allowlist and put it behind HTTPS (reverse proxy/tunnel) — see
  [AUTH-CLERK.md](AUTH-CLERK.md). Never expose local/demo mode.
- AllBot is single-team: every allowlisted user shares the same bots and
  memory. Per-user rosters are on the roadmap.

## Bot templates 🧩

**🧩 Templates** adds a ready-made bot in one click:

| Template | Engine preset | For |
|---|---|---|
| 🎬 Konten | Claude Code | Content scripts, hooks, captions, schedules |
| 🖥️ Server | Codex | Servers, deployments, logs, disk |
| 🔎 Riset Mendalam | Antigravity | Deep research with sources |
| 💻 Coding | Codex | Write, review, test code |
| ✍️ Penulis | Claude Code | Articles in your voice |
| 📊 Data | Codex | Data/spreadsheet analysis |

**Honest limits**

- A template is just a name + role prompt + engine preset. The preset
  engine still has to be **installed and signed in** on your server
  (check the 🔑 AI accounts panel) — or swap the engine in bot settings.
- Adding the same template twice creates a "… 2" copy. Templates don't
  include memory, files, or schedules.

## Usage / quota estimate + Chief auto-pick 📊

The **📊 Usage & quota** panel counts every AllBot run per engine (runs +
estimated tokens, where est. tokens ≈ characters ÷ 4, prompt + reply).
Turn on **"Chief auto-picks a freer engine over quota"** and, once Chief's
engine passes a quota you set, Chief automatically runs on the
least-used engine among your other bots instead.

**Honest limits**

- This is a **local estimate of AllBot's own runs only**. AllBot cannot
  read your real Claude/ChatGPT/Gemini subscription quota or usage outside
  AllBot, and character-based token estimates are rough.
- Quotas are set via the API today
  (`PATCH /api/usage/settings` with `{ "quotas": { "claude-code": 200000 } }`
  in estimated tokens); the panel itself only has the auto-pick toggle.
- Auto-pick applies to **Chief only** (delegated/custom bots keep their
  engines), picks by lowest estimated usage, and doesn't verify the
  fallback engine is installed/signed in — keep the 🔑 panel green.
  There's no in-chat notice when Chief switches engine; the panel is the
  source of truth.
- Only the newest 1,000 usage records are kept, so totals are a rolling
  window, not lifetime billing.

## Where your data lives

All on your server, all plain files you can back up by copying folders:

| Data | Location |
|---|---|
| Bot team config | `config/allbot.config.json` |
| Chat history per bot | `data/history/<bot>.json` (newest 500 entries) |
| Memory, schedules, notifications, groups, approvals, usage, devices, settings | `data/allbot-store.json` |
| Uploaded files | `<bot workspace>/uploads/` |

Provider credentials never enter these files — they stay inside each
provider's official CLI. See [ARCHITECTURE.md](ARCHITECTURE.md) for the
request flow and security model, and [ROADMAP.md](ROADMAP.md) for what's
next.

## Connectors, browser, computer, skills

See [CONNECTORS.md](CONNECTORS.md), [BROWSER-AGENT.md](BROWSER-AGENT.md),
[COMPUTER-CONTROL.md](COMPUTER-CONTROL.md), and `skills/README.md`.
Honest limits: connector tokens live in `data/allbot-store.json` on your
server (protect that file; it is git-ignored via `data/`), Google needs
your own OAuth client, WhatsApp/Zernio need their paid/API accounts,
browser screenshots need a local Chromium/Chrome, computer control is a
fixed safe-command list (not arbitrary shell, no mouse/keyboard control),
and skills are prompt packs, not sandboxed code plugins. Skills can be
installed from any public GitHub repo in the 🎒 Skills dialog
(`owner/repo`, repo URL, or `/tree/<branch>/<subfolder>` URL; multi-skill
repos let you pick). Downloads are validated (10 MB archive / 500 files /
2 MB per file, path traversal and links rejected), installed under
`skills-installed/` with source + commit recorded, and scripts inside a
skill are listed and need explicit approval before the skill can be
enabled — AllBot never runs them automatically.

## Onboarding, push, backup, fallback, desktop, releases

First open shows a short onboarding (sign-in → connect AI → template →
chat with Chief); it can be dismissed and is remembered. Web Push needs
`VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY`/`VAPID_SUBJECT` on the server plus
HTTPS; without them, notifications stay in-app. Backup export contains
bots/chat/memory/schedules/groups/settings and **never connector tokens**;
import replaces those collections. Engine fallback retries the bot's
fallback engines in order and records switches in the fallback log/audit.
Desktop is an Electron scaffold in `desktop/` (build per OS; unsigned
builds warn on Windows/macOS) plus the installable PWA. Releases:
`node scripts/release.mjs` builds a tarball + SHA-256 + changelog entry;
the app checks GitHub Releases for a newer version.
