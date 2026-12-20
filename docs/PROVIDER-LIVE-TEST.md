# Provider live test

Generated 2026-12-20T19:15:29.667Z on linux/x64, Node v24.22.1.

Chat is only attempted with `--chat` and only succeeds with the owner's own logged-in subscription. This harness never logs in and never reads credential files.

| Provider | CLI | Installed | Version | Live chat | Login (owner) |
|---|---|---|---|---|---|
| Claude Code | claude | no | - | not run (pass --chat; needs your logged-in account) | Run claude once, sign in with Claude Pro/Max (server: claude setup-token). |
| Muse | codex | yes | codex-cli 0.164.0-alpha.9 | not run (pass --chat; needs your logged-in account) | Run codex login or codex login --device-auth with your ChatGPT plan. |
| Meta Muse | muse | no | - | not run (pass --chat; needs your logged-in account) | Run muse once, sign in in the browser with your Muse subscription. |
| Antigravity CLI | agy | no | - | not run (pass --chat; needs your logged-in account) | Run agy, Continue with Google; SSH: agy login --no-browser. |
| Gemini CLI | gemini | no | - | not run (pass --chat; needs your logged-in account) | Consumer plans moved to Antigravity Jun 2026; needs GEMINI_API_KEY or Code Assist seat. |
| Muse | copilot | no | - | not run (pass --chat; needs your logged-in account) | Run copilot, /login with your GitHub Copilot account. |
| Grok Build | grok | no | - | not run (pass --chat; needs your logged-in account) | Run grok login or grok login --device-auth. |
| Cursor Agent CLI | agent | no | - | not run (pass --chat; needs your logged-in account) | Run agent login (older alias: cursor-agent). |
| OpenCode | opencode | no | - | not run (pass --chat; needs your logged-in account) | Run opencode auth login (Go/Zen or any provider). |
| Qwen Code | qwen | no | - | not run (pass --chat; needs your logged-in account) | Use /auth in qwen: Qwen Plus/Pro or Coding Plan; API key recommended for headless. |
| Kimi Code CLI | kimi | no | - | not run (pass --chat; needs your logged-in account) | Run kimi, /login with your Kimi account. |
| Amp | amp | no | - | not run (pass --chat; needs your logged-in account) | Run amp login. |
| Kiro CLI | kiro-cli | no | - | not run (pass --chat; needs your logged-in account) | Run kiro-cli login. |
| Crush | crush | no | - | not run (pass --chat; needs your logged-in account) | Configure a provider in Crush. |
| Goose | goose | no | - | not run (pass --chat; needs your logged-in account) | Run goose configure, connect a provider. |
| Cline CLI | cline | no | - | not run (pass --chat; needs your logged-in account) | Sign in with Cline account or own provider key. |
| Aider | aider | no | - | not run (pass --chat; needs your logged-in account) | Set a provider key. |
| Ollama (local) | ollama | no | - | not run (pass --chat; needs your logged-in account) | No account; pull a model first. |
| Mock (demo/testing) | - | n/a | - | No local CLI (API/demo engine). | - |
| OpenAI-compatible API | - | n/a | - | No local CLI (API/demo engine). | - |
