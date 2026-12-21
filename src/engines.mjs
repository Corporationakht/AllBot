const E = (id, name, vendor, command, args, status, login, docs = "") =>
  ({ id, name, vendor, command, args, versionArgs: ["--version"], status, login, docs });

export const ENGINES = [
  E("claude-code", "Claude Code", "Anthropic", "claude", ["-p", "{prompt}"], "subscription",
    "Run claude once, sign in with Claude Pro/Max (server: claude setup-token).", "code.claude.com/docs/en/headless"),
  E("codex", "Muse", "OpenAI", "codex", ["exec", "{prompt}"], "subscription",
    "Run codex login or codex login --device-auth with your ChatGPT plan.", "developers.openai.com/codex/noninteractive"),
  E("muse", "Meta Muse", "Meta", "muse", ["exec", "{prompt}"], "subscription",
    "Run muse once, sign in in the browser with your Muse subscription.", "dev.meta.ai/docs/muse-code"),
  E("antigravity", "Antigravity CLI", "Google", "agy", ["-p", "{prompt}"], "subscription",
    "Run agy, Continue with Google; SSH: agy login --no-browser.", "antigravity.google/docs/cli/headless/"),
  E("gemini-cli", "Gemini CLI", "Google", "gemini", ["-p", "{prompt}"], "api-key",
    "Consumer plans moved to Antigravity Jun 2026; needs GEMINI_API_KEY or Code Assist seat.", "geminicli.com/docs/get-started/authentication/"),
  E("copilot", "Muse", "GitHub", "copilot", ["-p", "{prompt}", "--allow-all-tools"], "subscription",
    "Run copilot, /login with your GitHub Copilot account.", "docs.github.com/en/copilot"),
  E("grok-build", "Grok Build", "xAI", "grok", ["-p", "{prompt}"], "subscription",
    "Run grok login or grok login --device-auth.", "docs.grok.com/build/cli/headless-scripting"),
  E("cursor", "Cursor Agent CLI", "Cursor", "agent", ["-p", "{prompt}", "--output-format", "text"], "subscription",
    "Run agent login (older alias: cursor-agent).", "cursor.com/docs/cli/headless"),
  E("opencode", "OpenCode", "OpenCode", "opencode", ["run", "{prompt}"], "subscription",
    "Run opencode auth login (Go/Zen or any provider).", "opencode.ai/docs/cli/"),
  E("qwen-code", "Qwen Code", "Alibaba", "qwen", ["-p", "{prompt}"], "subscription",
    "Use /auth in qwen: Qwen Plus/Pro or Coding Plan; API key recommended for headless.", "github.com/QwenLM/qwen-code"),
  E("kimi-code", "Kimi Code CLI", "Moonshot AI", "kimi", ["-p", "{prompt}"], "subscription",
    "Run kimi, /login with your Kimi account.", "moonshotai.github.io/kimi-code/en/"),
  E("amp", "Amp", "Sourcegraph", "amp", ["-x", "{prompt}"], "subscription",
    "Run amp login.", "ampcode.com/manual"),
  E("kiro", "Kiro CLI", "AWS", "kiro-cli", ["chat", "--no-interactive", "{prompt}"], "subscription",
    "Run kiro-cli login.", "kiro.dev/docs/cli/"),
  E("crush", "Crush", "Charm", "crush", ["run", "-y", "{prompt}"], "api-key",
    "Configure a provider in Crush.", "github.com/charmbracelet/crush"),
  E("goose", "Goose", "Block", "goose", ["run", "-t", "{prompt}"], "api-key",
    "Run goose configure, connect a provider.", "block.github.io/goose"),
  E("cline", "Cline CLI", "Cline", "cline", ["--yolo", "{prompt}"], "subscription",
    "Sign in with Cline account or own provider key.", "docs.cline.bot/cline-cli/overview"),
  E("aider", "Aider", "Aider", "aider", ["--message", "{prompt}", "--yes-always"], "api-key", "Set a provider key."),
  E("ollama", "Ollama (local)", "Ollama", "ollama", ["run", "llama3.1", "{prompt}"], "local", "No account; pull a model first."),
  E("mock", "Mock (demo/testing)", "AllBot", null, [], "local", "Built in; echoes replies."),
];

const NPM_PACKAGES = {
  "claude-code": "@anthropic-ai/claude-code",
  codex: "@openai/codex",
  "gemini-cli": "@google/gemini-cli",
  copilot: "@github/copilot",
  opencode: "@opencode/cli",
};
for (const e of ENGINES) if (NPM_PACKAGES[e.id]) e.install = { npm: NPM_PACKAGES[e.id] };

ENGINES.push(E("openai-compatible", "OpenAI-compatible API", "Any provider", null, [], "api-key",
  "Set ALLBOT_API_BASE_URL and ALLBOT_API_MODEL plus your provider key in the environment."));

export function getEngine(id) {
  return ENGINES.find((e) => e.id === id) || null;
}

export function validateEngines(list = ENGINES) {
  const seen = new Set();
  for (const e of list) {
    if (!e.id || seen.has(e.id)) throw new Error(`Duplicate or missing engine id: ${e.id}`);
    seen.add(e.id);
    if (!["subscription", "api-key", "local", "unavailable"].includes(e.status)) {
      throw new Error(`Engine ${e.id} has invalid status ${e.status}`);
    }
    if (e.command && !e.args.includes("{prompt}")) {
      throw new Error(`Engine ${e.id} args must contain {prompt}`);
    }
  }
  return true;
}
