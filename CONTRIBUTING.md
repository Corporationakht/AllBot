# Contributing

Thanks for helping AllBot grow. AllBot is server/web first: a
dependency-free Node.js server + web/PWA UI with no sign-in, and bots
driven through each provider's **official CLI** signed in locally on the
user's own machine. The Android APK is experimental and lower priority —
see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and
[docs/ROADMAP.md](docs/ROADMAP.md).

By participating you agree to the [Code of Conduct](CODE_OF_CONDUCT.md).
Found a security problem? Don't open a public issue — follow
[SECURITY.md](SECURITY.md).

English or Bahasa Indonesia are both fine in issues and pull requests;
the docs use both.

## Setup

Requirements: Node.js ≥ 20. There are **no dependencies** to install —
the server and UI use only the Node standard library and plain browser
APIs, and contributions must keep it that way.

```bash
git clone https://github.com/Corporationakht/AllBot.git
cd AllBot
cp config/allbot.config.example.json config/allbot.config.json
npm start            # http://127.0.0.1:8787
npm run check-engines  # which provider CLIs are installed/signed in
```

Without `ALLBOT_TOKEN` the server allows every request. That is fine on
`127.0.0.1` for development; never expose it that way.
The built-in **Mock** engine (the Demo bot) lets you try the UI with no
account at all. For the engine list and how each provider signs in,
see [docs/ENGINES.md](docs/ENGINES.md).

Project layout:

| Path | What |
|---|---|
| `src/server.mjs` | HTTP API + NDJSON streaming |
| `src/auth.mjs` | Optional shared token (`ALLBOT_TOKEN`) |
| `src/engines.mjs` | Registry of official provider CLIs |
| `src/runner.mjs` | Spawn a CLI headlessly, safely (no shell) |
| `src/resolve-command.mjs` | Find a CLI on PATH, including Windows npm `.cmd` shims |
| `src/engine-install.mjs` | One-click `npm install -g` for engines with an npm package |
| `src/history.mjs` / `src/config.mjs` | Per-bot JSON history / config |
| `public/` | Web/PWA chat UI (dependency-free) |
| `config/` | Example bot team (`allbot.config.example.json`) |
| `deploy/` | systemd unit + VPS install script |
| `test/` | `node --test` suites |
| `docs/` | Architecture, roadmap, engines, auth, APK notes |
| `android/` | Experimental native APK (lower priority) |

## Tests

```bash
npm test
```

`npm test` must pass before you open a pull request; CI runs the same
command on every push and PR. Add or extend a test in `test/` for any new
behavior (new engine entries are covered by registry validation — see
below — but behavior changes need their own test).

## Adding an engine

Engines live in `src/engines.mjs`. Each entry is one provider's official
CLI driven headlessly:

```js
E("my-engine",            // id: lowercase, unique, stable (used in config)
  "My Engine",            // display name
  "Vendor",               // provider
  "mycli",                // command on PATH (null for built-in/API engines)
  ["run", "{prompt}"],    // args; "{prompt}" becomes ONE argv entry, no shell
  "subscription",         // status: subscription | api-key | local | unavailable
  "Run mycli login …",    // how the user signs in, in one line
  "vendor.example/docs")  // vendor docs for the headless mode
```

Checklist for a new engine:

1. Verify the headless command and sign-in flow against the **vendor's
   own documentation** and link it in the entry and in
   [docs/ENGINES.md](docs/ENGINES.md) (add a row to the matching table:
   subscription / API key / local).
2. `args` must contain `"{prompt}"` exactly as its own entry — the prompt
   is passed as a single argv item and never through a shell.
3. Pick the honest `status`: `subscription` only if the official CLI
   signs in with a paid plan; `api-key` if it needs a key; `local` if it
   runs on the machine with no account.
4. Run `npm test` (registry validation checks ids, statuses, and the
   `{prompt}` rule) and, if you have the CLI installed,
   `npm run check-engines`.
5. Mention in the PR whether you tested the engine live with a real
   account, or only verified it from the vendor docs.

## Official CLIs/APIs only

This is the project's core rule, and it is not negotiable:

- **Only** drive a provider through its official CLI or official API,
  signed in by the user themselves on their own machine, through the
  provider's own login flow.
- **Never** scrape, extract, copy, proxy, or reuse subscription tokens,
  session cookies, or credentials; never impersonate an official client
  (borrowed `client_id`s, internal/undocumented endpoints, spoofed
  headers) to make a subscription work outside the official CLI/API.
- AllBot must never see or store provider credentials. If a feature
  needs AllBot to hold a user's provider token, it doesn't belong here.
- The APK contains one older, explicitly-labelled experimental
  subscription-login path ([docs/SUBSCRIPTION-LOGIN.md](docs/SUBSCRIPTION-LOGIN.md))
  kept for reference with prominent risk warnings. It is **not** a
  precedent: do not extend it, add providers to it, or copy its approach
  into the server/web path. The supported direction is the official CLI
  running locally ([docs/TERMINAL-LOKAL.md](docs/TERMINAL-LOKAL.md) for
  the APK experiment, [docs/ENGINES.md](docs/ENGINES.md) for the server).
- When in doubt about a provider's terms, link the relevant vendor docs
  in your PR and ask before building on it.

## Secrets: never commit them

- Real secrets (`ALLBOT_TOKEN`, provider API keys,
  session tokens, `.env` files, `config/allbot.config.json`) must never
  be committed. `.env`, the real config, history, and workspaces are
  already in `.gitignore` — keep it that way.
- `.env.example` and `config/allbot.config.example.json` contain
  **placeholders only**. If you add a new environment variable, document
  it there with an empty/example value.
- Don't paste secrets into issues, PRs, logs, or screenshots. Redact
  tokens from any log output you share (`pk_test_…` publishable keys are
  public by design; `sk_…` secret keys never are).
- If you accidentally commit or post a secret: rotate/revoke it first,
  then tell the maintainers. Removing it from git history alone is not
  enough — assume it is compromised.

## Style and pull requests

- Node standard library only in the server; keep the UI dependency-free.
  No new runtime dependencies without prior discussion in an issue.
- Small, focused pull requests with a clear description: what changed,
  why, and how you tested it. One topic per PR.
- Update the docs in the same PR when behavior changes (especially
  `docs/ENGINES.md` for engines).
- Don't reformat or refactor unrelated code in the same PR.
