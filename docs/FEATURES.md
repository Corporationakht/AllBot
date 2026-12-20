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
| Live voice (streaming TTS, barge-in) | 🎙️ Live voice | ✅ browser-dependent |
| Screen share to bot (consent + audit) | 🖥️ Share screen | ✅ browser-dependent |
| E2EE encrypted sync blob | 🔐 Encrypted sync | ✅ backup copy only |
| Public API + signed webhooks | 🔌 API & webhooks, `docs/openapi.yaml` | ✅ |
| Plugin SDK (templates/validator/examples) | `sdk/`, `docs/PLUGIN-SDK.md` | ✅ format + validator |
| Local usage analytics + CSV | 📈 Analytics | ✅ estimate only |
| Accessibility + performance pass | whole UI, `scripts/audit-assets.mjs` | ✅ |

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

## Live voice 🎙️

**🎙️ Live voice** is hands-free conversation with the current bot:
continuous speech recognition (interim transcript shown live) sends each
finished sentence to chat, and the bot's reply is spoken
**sentence-by-sentence while it streams**, not only at the end.
**Barge-in:** start talking and the bot stops speaking immediately;
there are also Pause/Resume-speech and Interrupt buttons.

**Honest limits**

- Needs `SpeechRecognition` + `speechSynthesis` (Chrome/Edge best). If
  either is missing the dialog says so clearly and typing/🎤 dictation is
  the fallback — nothing silently fails.
- Barge-in is a basic heuristic (interim transcript that doesn't match
  what the bot is saying). Without headphones the recognizer may hear
  the bot itself; recognition in Chrome is processed by the browser
  vendor, not fully offline.

## Screen share 🖥️

**🖥️ Share screen** uses `getDisplayMedia`: you pick a screen/window/tab,
preview it, tick consent, then **Capture & send** (frame → JPEG ≤1280px →
bot workspace → attached to a chat message) or capture-and-attach only.
Optional auto-frame uploads a frame every 15 s to the bot workspace
(no chat spam). **Chief can request a screenshot** by ending a reply with
`[[ALLBOT_SCREENSHOT]]` — the UI then asks you to approve or deny; nothing
is captured before approval. Every share-start/capture/auto-frame/stop
and request decision is written to the **audit log** (`screen:*`).

**Honest limits**

- Browser support varies (desktop Chrome/Edge best; many mobile browsers
  lack `getDisplayMedia` — the dialog says so; fallback is attaching a
  screenshot with 📎). Whether the bot actually *sees* the image depends
  on its engine CLI, same as image attachments.
- Frames are stills, not a video stream to the bot. Auto-frame is upload
  only; ask the bot about the latest frame in chat.

## Encrypted sync (E2EE) 🔐

**🔐 Encrypted sync** encrypts your backup (bots, chats, memory,
schedules, groups, settings — never connector tokens) **in the browser**
with a passphrase you choose: PBKDF2-SHA256 (310,000 iterations, random
salt) → AES-GCM-256 via WebCrypto. The server stores **ciphertext only**
(`PUT/GET/DELETE /api/e2ee/blob`) and rejects any plaintext-looking
fields. Restore downloads, decrypts locally, shows a summary, and only
imports after you confirm. **Lock session** clears the passphrase from
the page; it is never sent or stored.

**Honest limits**

- This protects the **sync/backup copy at rest** on the server. Live
  chat/history on the server remains readable there — bots need it to
  run. It is not end-to-end encrypted chat.
- **Forgotten passphrase = unrecoverable.** There is no reset, by design.
- Needs a secure context (HTTPS or localhost) for WebCrypto.

## Public API + webhooks 🔌

**🔌 API & webhooks** creates per-user API tokens (`abt_…`, shown once,
only the SHA-256 hash stored, revocable) with scopes `bots:read`,
`chat:write`, `tasks:read`, `tasks:write`:

- `GET /api/v1/bots`, `POST /api/v1/chat` (non-streaming reply, saved to
  history), `GET/POST /api/v1/tasks`, `POST /api/v1/tasks/:id/run`.
  Full spec: [openapi.yaml](openapi.yaml).
- Tokens act as a team **member** (private bots hidden) and sensitive
  chat messages return **202 approval-required** instead of running.
- Outbound **webhooks** for `chat.completed`, `task.created`,
  `task.completed`, `approval.required` (+ test button), signed with
  `x-allbot-signature: sha256=HMAC_SHA256(secret, rawBody)`, SSRF-guarded,
  10 s timeout, last delivery recorded. Secret shown once.

**Honest limits**

- No rate limiting or per-token expiry yet — revoke tokens you no longer
  use, and only expose the API over HTTPS/your own network.
- Webhook delivery is single-attempt (no retry queue); check
  last-delivery status in the dialog.

## Plugin SDK 🧩

`sdk/` ships connector + skill **templates**, runnable **examples**
(`hello-connector` ping/echo, `hello-skill`), and a **validator**
(`node sdk/validate.mjs <dir>`, exit-code friendly). See
[PLUGIN-SDK.md](PLUGIN-SDK.md).

**Honest limits**

- The SDK is format + validation + examples. Built-in connectors and
  GitHub-installed skills remain the supported runtime paths; arbitrary
  third-party connector code is not auto-loaded into the server (it would
  run with your server's privileges — review first).
- `permissions`/`tools` are declarations for review, not a sandbox.

## Local analytics 📈

**📈 Analytics** charts AllBot's own usage records as dependency-free SVG
bars: est. tokens + runs **by bot, by engine, by kind**
(chat/group/schedule/api) and **per day (14 days)**, plus schedule and
approval counts. **Export CSV** downloads the raw records
(`/api/analytics.csv`).

**Honest limits**

- Local estimate only (est. tokens ≈ chars/4, newest 1,000 runs).
  Provider subscription quota still cannot be read by AllBot.

## Accessibility + performance ♿

- Skip-to-chat link, labelled landmarks, `role="log"` messages,
  aria-labels on icon buttons, labelled composer, `role="status"`
  regions, dialog `aria-labelledby`.
- Visible `:focus-visible` keyboard focus, copy button reachable by
  keyboard, 40px touch targets, forced-colors support, and
  `prefers-reduced-motion` disables animation/transitions.
- Contrast fixes measured: muted text 4.6:1 → **6.5:1** on the app
  background; accent text on soft accent 4.4:1 → **5.7:1**.
- Performance: extras (voice/screen/E2EE/API/analytics, 26.6 KB raw /
  9.3 KB gzip) are **lazy-loaded on first use**; initial page is
  108.2 KB raw / **33.3 KB gzip** (HTML+CSS+deferred JS); static text
  assets are gzipped by the server, images cache 1 day, JS/CSS 5 min,
  HTML stays no-store. Audit any time with
  `node scripts/audit-assets.mjs` (per-file budget 120 KB; largest file
  is the 93.6 KB PWA icon-512, bot icons ≈50 KB each, lazy-decoded).

**Honest limits**

- No automated screen-reader test pass yet; bot icon PNGs are still
  ~50 KB each (owner artwork, kept as-is, lazy-loaded + cached).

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
