# MCP management (🧩 MCP)

Add an MCP server once in AllBot, pick which bots use it, and AllBot
syncs it into the official MCP config of each bot's engine — no
hand-editing a different config file per CLI.

## Add a server

- **Catalog** — filesystem, GitHub, fetch, memory, sequential thinking,
  Playwright, Context7, DeepWiki, prefilled with their official config.
  Edit paths/tokens after adding (GitHub needs
  `GITHUB_PERSONAL_ACCESS_TOKEN` in env).
- **Manual** — stdio (`command` + `args` + env JSON) or HTTP/SSE
  (`url` + headers JSON).
- **Import** — paste standard config JSON:
  `{"mcpServers":{"fetch":{"command":"uvx","args":["mcp-server-fetch"]}}}`
  (OpenCode `{"mcp":{...}}` form is also accepted).

Catalog and imported servers start **disabled and unapproved**:
importing never auto-runs a local command.

## Test, enable, assign

- **Test** runs the MCP handshake (`initialize`) and lists the server's
  tools, resources, and prompts. Testing or enabling a local stdio
  server asks for your approval first, showing the exact command.
- **Enable/disable** and **Delete** take effect in engine configs on
  the next sync (automatic after changes, or **↻ Sync to engines**).
- **Per bot:** tick which bots use each server. Engines sync the union
  of enabled servers selected by their bots. Bots whose engine has no
  MCP config AllBot can write are marked ⚠️ and keep the selection in
  AllBot only.

## Where config is written

| Engine | File | Format |
|---|---|---|
| Claude Code | `~/.claude.json` | `mcpServers` (`type: http/sse` for remote) |
| Codex | `~/.codex/config.toml` | `[mcp_servers.<name>]` |
| Gemini CLI | `~/.gemini/settings.json` | `mcpServers` (`httpUrl` for remote) |
| Antigravity | `~/.gemini/antigravity/mcp_config.json` | `mcpServers` (`serverUrl` for remote) |
| Copilot CLI | `~/.copilot/mcp-config.json` | `mcpServers` (`type: local/http`) |
| Cursor | `~/.cursor/mcp.json` | `mcpServers` |
| OpenCode | `~/.config/opencode/opencode.json` | `mcp` (`type: local/remote`) |
| Qwen Code | `~/.qwen/settings.json` | `mcpServers` (`httpUrl` for remote) |
| Kimi Code | `~/.kimi/mcp.json` | `mcpServers` |
| Cline | `~/.cline/data/settings/cline_mcp_settings.json` | `mcpServers` |
| Kiro | `~/.kiro/settings/mcp.json` | `mcpServers` |
| Amp | `~/.config/amp/settings.json` | `amp.mcpServers` |
| Crush | `~/.config/crush/crush.json` | `mcp` |

Muse, Grok Build, Goose, Aider, Ollama, mock, and OpenAI-compatible
have no MCP config AllBot can write yet.

## Safety

- Your existing config is preserved: AllBot only adds/updates/removes
  the servers it manages, and writes a timestamped
  `<file>.allbot-backup-…` copy before every change. Invalid JSON is
  left untouched and reported.
- Env/header secrets stay in the local AllBot store (mode `0600`) and
  the engine config files on this device; API responses mask values
  (key names only) and backup export never includes MCP servers.
- Only owner/admin can manage MCP. Every add/import/test/enable/
  assign/sync/delete is written to the audit log.
- An MCP server runs with your user's permissions when its engine
  starts it. Only approve commands you trust.
