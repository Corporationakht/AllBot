# Custom providers (🔀 Providers)

Use any OpenAI-compatible third-party endpoint alongside — or instead
of — the official provider CLIs. Add as many as you like.

## Presets

OpenRouter, 9router (local), FreeLLM, Ollama (local), LM Studio
(local), Groq, DeepSeek, Together AI, and fully custom. A preset only
prefills name + base URL; edit both freely (check your gateway's docs
for its exact base URL, e.g. 9router/FreeLLM ports and paths).

## Add and test

Name, base URL (usually ending `/v1`), API key (blank for local
Ollama/LM Studio), default model, and optional extra headers JSON
(e.g. OpenRouter's `HTTP-Referer`).

**Test + models** calls `GET /models` and fills the model picker; if
`/models` is unavailable it falls back to a 1-token chat ping when a
default model is set. Errors show the provider's HTTP status and
message.

## Per bot, delegation, fallback

- Tick a provider for a bot and choose its model; that bot chats via
  the provider with streaming replies. Reset returns it to its CLI
  engine.
- Chief delegation runs each bot through the same path, so Research or
  a custom bot can answer via a custom provider while Chief stays on
  Claude Code (or any mix).
- Mark a provider as fallback: if a bot's provider/CLI fails, AllBot
  tries fallback providers, then the CLI engine and its fallbacks.
  Every switch is recorded in the fallback/audit log.
- Tool calling: the client sends OpenAI-style `tools` and executes
  returned `tool_calls` when tools are wired for a bot; if a provider
  requests tools that are not enabled, the reply says so clearly
  instead of failing silently.

## Safety

- API keys and header secrets stay in the local AllBot store on your
  device/server (file mode `0600`), are shown masked (`••••1234`),
  and never join backup export.
- Only owner/admin can manage providers or assign them to bots.
- A provider sees the prompts of bots assigned to it — choose
  third-party endpoints you trust, especially free routers.
