# Engines: every AI you can sign in to

Verified against vendor documentation, December 2026. AllBot drives each
provider's **official CLI** headlessly on the machine running the AllBot
server; you sign in once on that machine, through the provider's own
login flow, and the CLI caches its own session. AllBot never touches
tokens. (This is the only sign-in; AllBot itself has no login. The experimental APK paths
are documented separately in [TERMINAL-LOKAL.md](TERMINAL-LOKAL.md) and
[SUBSCRIPTION-LOGIN.md](SUBSCRIPTION-LOGIN.md).)

Status meanings: **subscription** = sign in with a paid plan ·
**api-key** = needs an API key · **local** = runs on your machine, no account.

This page mirrors the registry in `src/engines.mjs` (engine ids there are
what you put in `config/allbot.config.json`). If the two ever disagree,
the registry is what the server actually runs — please open an issue or
PR to fix the docs. Adding an engine? See
[CONTRIBUTING.md](../CONTRIBUTING.md#adding-an-engine).

## Subscription sign-in

| Engine | Command | Sign in | Headless | Source |
|---|---|---|---|---|
| Claude Code | `claude` | `claude` / `claude auth login` (Pro/Max); server: `claude setup-token` | `claude -p "…"` | code.claude.com/docs/en/headless |
| Muse | `codex` | `codex login` / `codex login --device-auth` (ChatGPT plan) | `codex exec "…"` | developers.openai.com/codex/noninteractive |
| Meta Muse | `muse` | `muse` first run → browser sign-in (Muse subscription); `/login` to redo | `muse exec "…"` | dev.meta.ai/docs/muse-code |
| Antigravity CLI | `agy` | `agy` → Continue with Google (Free/Pro/Ultra); SSH: `agy login --no-browser` | `agy -p "…"` | antigravity.google/docs/cli/headless/ |
| Muse | `copilot` | `copilot` → `/login` (GitHub Copilot plan) | `copilot -p "…" --allow-all-tools` | docs.github.com/en/copilot |
| Grok Build | `grok` | `grok login` / `grok login --device-auth` | `grok -p "…"` | docs.grok.com/build/cli/headless-scripting |
| Cursor Agent | `agent` (alias `cursor-agent`) | `agent login` | `agent -p "…" --output-format text` (add `--force` to apply edits) | cursor.com/docs/cli/headless |
| OpenCode | `opencode` | `opencode auth login` (Go/Zen or any provider) | `opencode run "…"` | opencode.ai/docs/cli/ |
| Kimi Code | `kimi` | `kimi login` (device code) or `/login` | `kimi -p "…"` | moonshotai.github.io/kimi-code/en/ |
| Amp | `amp` | `amp login` | `amp -x "…"` | ampcode.com/manual |
| Qwen Code | `qwen` | `/auth`: Qwen Plus/Pro, Coding Plan (API key advised headless) | `qwen -p "…"` | github.com/QwenLM/qwen-code |
| Kiro CLI | `kiro-cli` | `kiro-cli login` | `kiro-cli chat --no-interactive "…"` | kiro.dev/docs/cli/ |
| Cline CLI | `cline` | `cline auth`: Cline / ChatGPT subscription, or own provider key | `cline --yolo "…"` | docs.cline.bot/cline-cli/overview |

## API key

| Engine | Command | Setup | Headless |
|---|---|---|---|
| Gemini CLI | `gemini` | Consumer Google AI plans moved to Antigravity in Jun 2026; Gemini CLI now needs `GEMINI_API_KEY` or a Code Assist Standard/Enterprise seat | `gemini -p "…"` |
| Crush | `crush` | Hyper subscription sign-in, or provider API key | `crush run -y "…"` |
| Goose | `goose` | `goose configure` (API key, or ChatGPT/Copilot subscription providers) | `goose run -t "…"` |
| Aider | `aider` | Provider key env, e.g. `ANTHROPIC_API_KEY` | `aider --message "…" --yes-always` |
| OpenAI-compatible | — | `ALLBOT_API_BASE_URL` + `ALLBOT_API_KEY` + `ALLBOT_API_MODEL` (or per-bot `model`) | built-in HTTP client |

## Local / built-in

| Engine | Command | Notes |
|---|---|---|
| Ollama | `ollama` | No account; `ollama pull llama3.1`, then `ollama run llama3.1 "…"` |
| Mock | — | Built-in echo bot for trying the UI and running tests |

## Notes

- API keys set in the environment usually **override** subscription sign-in
  in these CLIs (e.g. `ANTHROPIC_API_KEY` beats Claude login in `-p` mode).
  Unset keys you don't mean to bill.
- Headless runs reuse the cached sign-in. On a VPS, sign in once over SSH
  (device-code / `--no-browser` flows where available).
- Check what is installed and signed in: `npm run check-engines`, or
  🔑 AI accounts in the app.
- One-click install: Claude Code (`@anthropic-ai/claude-code`), Codex
  (`@openai/codex`), Gemini CLI (`@google/gemini-cli`), Copilot
  (`@github/copilot`), and OpenCode (`@opencode/cli`) have an Install
  button in 🔑 AI accounts. It runs `npm install -g` on the AllBot machine
  and needs Node.js there. Engines without an official npm package link
  to their install docs instead. After installing, run the CLI once to
  sign in.
- Windows: CLIs installed by npm are `.cmd` shims. AllBot reads the shim
  and starts the real program (`node <entry>.js` or the bundled `.exe`)
  without a shell, so the prompt never passes through `cmd.exe`.
