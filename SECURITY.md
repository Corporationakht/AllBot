# Security Policy

AllBot runs AI provider CLIs, signed in with the user's own
subscriptions, on the user's own machine or VPS. A security bug here can
expose someone's bots, chat history, or provider accounts, so reports
are taken seriously and handled privately.

## Supported versions

AllBot is pre-1.0 and moves fast. Only the latest code on the `main`
branch is supported — please reproduce against current `main` before
reporting, and expect fixes to land there rather than as backports.

| Version | Supported |
|---|---|
| Latest `main` | ✅ |
| Older commits / APK builds | ❌ (update first) |

## Reporting a vulnerability

**Do not open a public issue, discussion, or pull request for a
vulnerability.**

Instead, report it privately through GitHub:

1. Go to the repository's **Security** tab →
   **Report a vulnerability** (GitHub private vulnerability reporting).
   This opens a private advisory visible only to you and the
   maintainers.
2. Include: what the issue is, where it is (file/route), steps to
   reproduce, the impact you believe it has, and the commit you tested.
3. **Never include real secrets** in a report — no Clerk secret keys,
   `ALLBOT_TOKEN` values, provider tokens, or session cookies. Redact
   them; a description of the shape is enough.

If private vulnerability reporting is unavailable to you, open a regular
issue that says only "I have a security report, please contact me" —
with no details — and a maintainer will arrange a private channel.

## What to expect

- Acknowledgement as soon as a maintainer sees the report; this is a
  small open-source project, so please allow a few days.
- We will confirm the issue, work on a fix on `main`, and credit you in
  the advisory/release notes unless you prefer to stay anonymous.
- Please give us a reasonable window to fix before disclosing publicly
  (90 days is the usual norm; sooner once a fix is out).

## In scope

Examples of what we want to hear about:

- Bypassing Clerk session verification or the email allowlist
  (`src/auth.mjs`), or reaching `/api/*` unauthenticated.
- Command injection through bot prompts, config, or engine arguments
  (the runner must never use a shell).
- Path traversal or file access outside a bot's workspace/history.
- Secrets leaking through the API, logs, or the frontend (e.g. a secret
  key served by `/api/config`).
- Unsafe defaults that expose an unauthenticated server.

## Out of scope

- Provider terms-of-service questions about the experimental APK
  subscription login — its risks are documented in
  [docs/SUBSCRIPTION-LOGIN.md](docs/SUBSCRIPTION-LOGIN.md); it is opt-in
  and not the supported path.
- Attacks that require already having the user's machine, provider
  account, or Clerk account.
- Exposing your own server in local/demo mode without Clerk after the
  built-in warnings (see [docs/AUTH-CLERK.md](docs/AUTH-CLERK.md)) — but
  if the warnings or defaults themselves are misleading, that *is* in
  scope.
- Vulnerabilities in the provider CLIs or Clerk themselves — report
  those to the respective vendor.

## Safe deployment reminders

- Keep the default `127.0.0.1` bind; expose only behind a reverse
  proxy/tunnel with Clerk sign-in **and** an email allowlist
  (`ALLBOT_ALLOWED_EMAILS`), or a long random legacy `ALLBOT_TOKEN`.
- Secrets live in the environment / `.env` (git-ignored), never in the
  repo. See [CONTRIBUTING.md](CONTRIBUTING.md#secrets-never-commit-them).
- Provider credentials stay inside each official CLI; AllBot never reads
  or proxies them. Report anything that breaks that guarantee.
