# Architecture

AllBot is **server/web first**: a small Node.js server you run on your own
machine or VPS, a dependency-free web/PWA chat UI, [Clerk](AUTH-CLERK.md)
sign-in for the user, and each bot driven through the **official CLI** of
its provider, signed in locally on that same machine with your own
subscription. The Android APK exists but is **experimental** and comes
later in priority — see [Android app (experimental)](#android-app-experimental)
below.

Every user runs their own AllBot with their own accounts. The project
owner's VPS is never shared with other users, so other people's usage
costs their own machine and their own subscriptions, not the owner's.

## Server + web UI (main path)

```
Browser / phone (PWA) ──HTTPS──> AllBot server (your machine/VPS, Node stdlib)
                                   ├─ public/           chat UI (bot list, bubbles, themes)
                                   │   └─ features.js   memory/schedules/groups/… dialogs + panels
                                   ├─ src/server.mjs    HTTP API + NDJSON streaming + scheduler
                                   ├─ src/auth.mjs      Clerk session verification (JWKS)
                                   ├─ src/engines.mjs   registry of official AI CLIs
                                   ├─ src/runner.mjs    spawn CLI headlessly, safely
                                   ├─ src/delegate.mjs  Chief delegation planning + synthesis
                                   ├─ src/history.mjs   per-bot JSON chat history + search
                                   ├─ src/store.mjs     memory/schedules/groups/approvals/usage store
                                   ├─ src/config.mjs    config loading (config/)
                                   └─ config/           your bot team
                                            │
              claude -p …   codex exec …   agy -p …   muse exec …   …
              (official CLIs, each signed in locally with your own plan)
```

- **No dependencies.** Node.js ≥ 20, standard library only, on both the
  server and the UI. `npm start` is the whole install.
- **Bots** are defined in `config/allbot.config.json` (copy the example):
  name, emoji, engine, role instructions, and a private working folder
  per bot. The shipped default team is exactly **Chief + Research** (chat
  opens on Chief); **＋ Custom bot** and the 🧩 templates add more. Chat
  history is plain JSON in `data/history/<bot>.json` (newest 500 entries).
- **Feature state** — shared memory, schedules, notifications, groups,
  approvals, usage records, seen devices, and settings (auto-pick,
  quotas) — lives in one plain-JSON file, `data/allbot-store.json`,
  managed by `src/store.mjs`. Uploaded attachments live in each bot's
  `<workspace>/uploads/`. Backing up AllBot = copying `config/` + `data/`
  (+ bot workspaces). User-facing behaviour and limits of every feature:
  [FEATURES.md](FEATURES.md).
- **Engines** are the provider CLIs in `src/engines.mjs`; the full list,
  sign-in methods, and headless commands are in [ENGINES.md](ENGINES.md).
  You sign in once per engine on the machine running AllBot, using the
  provider's own login flow. AllBot never sees, copies, or proxies the
  credentials — they stay inside each official CLI.
- **Deploy** on a VPS with the systemd unit and install script in
  [`deploy/`](../deploy/). The default bind is `127.0.0.1`; expose it only
  behind a reverse proxy/tunnel with Clerk sign-in enabled.

## Sign-in: two separate logins

1. **AllBot user sign-in — Clerk.** Google/GitHub/email (whatever you
   enable in your Clerk dashboard). The frontend loads ClerkJS with the
   publishable key served by `GET /api/config`; every API call carries the
   Clerk session token, and `src/auth.mjs` verifies it server-side
   (RS256 against Clerk JWKS, issuer/expiry/azp, optional email
   allowlist) before any `/api/*` route except health/config. Without
   Clerk the server runs in a loudly-warned local/demo mode that must
   never be exposed. The legacy `ALLBOT_TOKEN` shared token still works
   as an alternative. Setup: [AUTH-CLERK.md](AUTH-CLERK.md).
2. **AI subscription sign-in — each provider's official CLI**, locally on
   the AllBot machine (browser OAuth or device code, once per engine).
   This is unrelated to Clerk. See [ENGINES.md](ENGINES.md).

## Request flow

1. UI signs in with Clerk; API calls carry the session token (verified as
   above).
2. UI `POST /api/bots/:id/chat {message, attachments?, approvalId?}`.
3. **Approval gate:** if the message matches the sensitive-action keywords
   (send/post/delete/pay/deploy…, EN+ID) and carries no approved
   `approvalId`, the server stores a pending approval and streams
   `approval-required` instead of running anything. Approving in the UI
   re-sends the message with the approval id. (Keyword heuristic, not a
   sandbox — see [FEATURES.md](FEATURES.md).)
4. Server builds a prompt: bot role + last 10 history entries + message +
   attachment content (text files inlined, ≤ 8,000 chars; images/PDFs as a
   workspace file path for the CLI's own tools) + the shared-memory list.
5. **Chief delegation:** for Chief, `src/delegate.mjs` may first hand up
   to 3 sub-tasks to Research/custom bots (explicit `@Bot` mention,
   research keywords, or role match), run them in parallel on their own
   engines, then let Chief synthesize one combined answer. Delegated
   bots never delegate further. If usage auto-pick is on and Chief's
   engine is over its local quota estimate, Chief runs on the least-used
   other bot engine instead.
6. `runner` spawns the engine CLI **without a shell**, prompt as one argv
   entry, in the bot's own workspace, with timeout and output cap.
7. Stdout streams back as NDJSON lines (`chunk` / `delegation` / `done` /
   `error`). Every run is recorded in the usage estimate
   (chars ÷ 4 ≈ tokens, per engine/bot).
8. User and bot messages are appended to `data/history/<bot>.json`;
   delegated tasks/results also land in the delegated bot's history.

Other feature paths reuse the same runner: **group chat**
(`POST /api/groups/:id/chat`) runs each member in turn with Chief as
moderator; **scheduled tasks** are fired by a 30-second server timer when
due, append their result to the bot's history, and post an in-app
notification. **Voice** never reaches the server — dictation and
text-to-speech are browser speech APIs in `public/features.js`.

## Sync model (phone ↔ laptop)

There is no sync protocol and no AllBot cloud: all state lives on the one
server, so signing in with the same Clerk account from phone and laptop
shows the same bots/history/memory/schedules. Browsers send a lightweight
heartbeat (`POST /api/sync/heartbeat`) so the 🔄 Sync panel can list
recently seen devices. Consequences: the server must be reachable (VPS or
tunnel + HTTPS, Clerk + allowlist on), there is no offline mode, and
provider CLI sign-ins live on the server machine where bots run.

## Security model

- Credentials stay inside each provider's official CLI. AllBot never
  reads, copies, or proxies tokens — this keeps usage inside provider
  terms. Only official CLIs/APIs are supported; see
  [CONTRIBUTING.md](../CONTRIBUTING.md) and [SECURITY.md](../SECURITY.md).
- Default bind `127.0.0.1`; expose via reverse proxy/tunnel only with
  Clerk sign-in + email allowlist (or the legacy `ALLBOT_TOKEN`).
- No shell means prompt text cannot inject commands. Bot workspaces
  isolate file access per bot (combine with OS users/containers for hard
  isolation).
- Secrets live in the environment / `.env` (git-ignored), never in the
  repo. `.env.example` carries placeholders only.
- Shared memory is injected into prompts sent to provider CLIs — treat it
  as data shared with those providers and keep secrets out of it. The
  approval gate is a keyword check on the user's message; scheduled and
  group runs bypass it, so engine-CLI permissions and per-bot workspaces
  remain the real boundary.

## Why CLI-driven?

Subscription plans are sold for interactive/CLI use, not as APIs. Driving
the official CLI headlessly on your own machine is the supported way to
use a plan you pay for, and it works the same for every provider.

## Android app (experimental)

The native Android APK in `android/` is an experiment, not the main path,
and is not yet tested live on physical devices from the build
environment. It tries to run everything on the user's own phone:

- SQLite on-device for bots/history/settings; API keys encrypted with
  Android KeyStore, never leaving the phone.
- Clerk sign-in via the system browser (not an embedded WebView), with a
  deep link back into the app.
- Direct-from-phone bots with the user's own API key
  (OpenAI-compatible / Anthropic / Gemini API, streaming SSE).
- A local Alpine/PRoot terminal so the **official provider CLIs** can
  install and sign in on the phone itself, with AllBot as a friendly UI
  bridge — [TERMINAL-LOKAL.md](TERMINAL-LOKAL.md).
- An older, higher-risk subscription OAuth login kept as an explicit
  opt-in experiment — [SUBSCRIPTION-LOGIN.md](SUBSCRIPTION-LOGIN.md).
  Read its risk warning before using it.

Honest limits: a subscription (Claude Pro, ChatGPT Plus, Gemini
Advanced) is not an API key and cannot be used directly from the phone;
only the official CLI on a computer/server — or, experimentally, in the
phone's local terminal — can use it. Until the APK is proven on real
devices, the supported way to use AllBot is the server + web UI above.
