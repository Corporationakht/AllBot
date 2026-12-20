# Architecture

## Android app (native, phone-first)

The APK is a proper native Android app (Java Views, no WebView). Each user
runs it on their own phone with their own accounts — the project owner's VPS
is never shared with other users, so other people's usage costs their own
phone RAM/storage and their own API/server, not the owner's.

```
Phone (native APK)
  ├─ SQLite on-device: bots, chat history, settings
  ├─ API keys encrypted with Android KeyStore (AES-GCM), never leave phone
  ├─ Clerk sign-in via system browser (not embedded WebView), deep link back
  ├─ Path 1, direct from phone: OpenAI-compatible / Anthropic / Gemini API
  │    with the user's own API key, streaming SSE
  └─ Path 2, optional: user's OWN AllBot server (below) for subscription
       CLIs — Claude Code, Codex, Muse, Gemini CLI cannot run on Android,
       so subscription bots need a server the user controls
```

Honest limits: a subscription (Claude Pro, ChatGPT Plus, Gemini Advanced)
is not an API key and cannot be used directly from the phone; only the
official CLI on a computer/server can use it. Direct-from-phone bots need
an API key from the provider. The app says this in the bot editor.

## Server (optional, per user)

```
Phone (APK / PWA) ──HTTPS──> AllBot server (VPS, Node stdlib)
                               ├─ public/     chat UI (bot list, bubbles, themes)
                               ├─ src/server.mjs    HTTP API + NDJSON streaming
                               ├─ src/auth.mjs      Clerk session verification (JWKS)
                               ├─ src/engines.mjs   registry of AI CLIs
                               ├─ src/runner.mjs    spawn CLI headlessly, safely
                               ├─ src/history.mjs   per-bot JSON chat history
                               └─ config/           your bot team
                                        │
              claude -p …   codex exec …   agy -p …   muse exec …   …
              (each signed in with your own subscription, official CLI)
```

## Request flow

1. UI signs in with Clerk (Google/GitHub/email); every API call carries the
   Clerk session token. `src/auth.mjs` verifies it (RS256 against Clerk
   JWKS, issuer/expiry/azp, optional email allowlist) before any `/api/*`
   route except health/config. Local/demo mode without Clerk warns loudly.
2. UI `POST /api/bots/:id/chat {message}`.
3. Server builds a prompt: bot role + last 10 history entries + message.
4. `runner` spawns the engine CLI **without a shell**, prompt as one argv
   entry, in the bot's own workspace, with timeout and output cap.
5. Stdout streams back as NDJSON lines (`chunk` / `done` / `error`).
6. User and bot messages are appended to `data/history/<bot>.json`.

## Security model

- Credentials stay inside each provider's official CLI. AllBot never reads,
  copies, or proxies tokens — this keeps usage inside provider terms.
- Default bind `127.0.0.1`; expose via reverse proxy/tunnel only with Clerk
  sign-in + email allowlist (or the legacy `ALLBOT_TOKEN`). See AUTH-CLERK.md.
- No shell means prompt text cannot inject commands. Bot workspaces isolate
  file access per bot (combine with OS users/containers for hard isolation).

## Why CLI-driven?

Subscription plans are sold for interactive/CLI use, not as APIs. Driving
the official CLI headlessly is the supported way to use a plan you pay for
from your own server, and it works the same for every provider.
