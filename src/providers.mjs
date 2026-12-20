// Custom third-party providers: any OpenAI-compatible endpoint
// (OpenRouter, 9router, FreeLLM, Ollama, LM Studio, your own gateway…).
// API keys live only in the local AllBot store (mode 0600), are masked
// in API responses, and never join backup export.
export const PROVIDER_PRESETS = [
  { id: "openrouter", name: "OpenRouter", baseUrl: "https://openrouter.ai/api/v1",
    help: "Hundreds of models with one key. Get a key at openrouter.ai/keys." },
  { id: "9router", name: "9router", baseUrl: "http://127.0.0.1:20128/v1",
    help: "Local 9router gateway. Adjust the port if yours differs." },
  { id: "freellm", name: "FreeLLM", baseUrl: "https://api.freellm.ai/v1",
    help: "FreeLLM endpoint — verify the base URL from your FreeLLM dashboard." },
  { id: "ollama", name: "Ollama (local)", baseUrl: "http://127.0.0.1:11434/v1",
    help: "Local Ollama, no API key needed. Pull a model first: ollama pull llama3.1" },
  { id: "lm-studio", name: "LM Studio (local)", baseUrl: "http://127.0.0.1:1234/v1",
    help: "Local LM Studio server, usually no API key needed." },
  { id: "groq", name: "Groq", baseUrl: "https://api.groq.com/openai/v1", help: "Fast hosted open models." },
  { id: "deepseek", name: "DeepSeek", baseUrl: "https://api.deepseek.com/v1", help: "DeepSeek chat/reasoner models." },
  { id: "together", name: "Together AI", baseUrl: "https://api.together.xyz/v1", help: "Hosted open models." },
  { id: "custom", name: "Custom", baseUrl: "", help: "Any OpenAI-compatible base URL ending in /v1 (or your gateway path)." },
];

const slug = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const strMap = (v) => {
  const out = {};
  if (v && typeof v === "object" && !Array.isArray(v))
    for (const [k, val] of Object.entries(v)) if (val != null) out[String(k)] = String(val);
  return out;
};

export function normalizeProvider(input = {}, existing = {}) {
  const name = String(input.name ?? existing.name ?? "").trim();
  if (!name) throw new Error("Provider needs a name");
  const id = existing.id || slug(name);
  if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) throw new Error(`Invalid provider name: ${name}`);
  const baseUrl = String(input.baseUrl ?? existing.baseUrl ?? "").trim().replace(/\/+$/, "");
  let u; try { u = new URL(baseUrl); } catch { throw new Error(`Provider "${name}" needs a valid base URL`); }
  if (!["http:", "https:"].includes(u.protocol)) throw new Error("Provider base URL must be http(s)");
  return { ...existing, id, name, baseUrl,
    // Empty apiKey in an edit keeps the stored key.
    apiKey: String(input.apiKey ?? "").trim() || existing.apiKey || "",
    defaultModel: String(input.defaultModel ?? existing.defaultModel ?? "").trim(),
    headers: { ...(existing.headers || {}), ...strMap(input.headers) },
    enabled: input.enabled ?? existing.enabled ?? true,
    models: existing.models || [], lastTest: existing.lastTest || null };
}

export function publicProvider(p) {
  const { apiKey, headers, ...rest } = p;
  return { ...rest, hasApiKey: !!apiKey,
    apiKeyHint: apiKey ? `••••${apiKey.slice(-4)}` : "",
    headerKeys: Object.keys(headers || {}) };
}

const headersFor = (p) => ({ "content-type": "application/json",
  ...(p.apiKey ? { authorization: `Bearer ${p.apiKey}` } : {}), ...(p.headers || {}) });

async function providerError(res) {
  const text = await res.text().catch(() => "");
  let detail = text.slice(0, 300);
  try { detail = JSON.parse(text)?.error?.message || detail; } catch {}
  return new Error(`Provider HTTP ${res.status}${detail ? `: ${detail}` : ""}`);
}

export async function fetchProviderModels(provider, options = {}) {
  const fetchImpl = options.fetchImpl || fetch;
  const res = await fetchImpl(`${provider.baseUrl}/models`, {
    headers: headersFor(provider),
    signal: AbortSignal.timeout(options.timeoutMs || 15000) });
  if (!res.ok) throw await providerError(res);
  const data = await res.json();
  const list = Array.isArray(data?.data) ? data.data : Array.isArray(data) ? data : [];
  return list.map((m) => typeof m === "string" ? m : m.id).filter(Boolean).sort();
}

export async function testProvider(provider, options = {}) {
  const at = new Date().toISOString();
  try {
    let models = [];
    try { models = await fetchProviderModels(provider, options); }
    catch (e) {
      if (!provider.defaultModel) throw e;
      // /models unavailable: fall back to a 1-token chat ping.
      await runProviderChat(provider, { model: provider.defaultModel,
        prompt: "ping", maxTokens: 1, ...options });
      return { at, ok: true, models, note: "/models unavailable; chat ping OK" };
    }
    return { at, ok: true, models };
  } catch (e) {
    return { at, ok: false, models: [], error: e.message };
  }
}

// Streaming chat completions. Supports tool calling when the caller
// passes `tools` + `executeTool(name, args)`; loops at most 3 rounds.
export async function runProviderChat(provider, options = {}) {
  const { prompt, messages, onChunk, tools, executeTool } = options;
  const model = options.model || provider.defaultModel;
  if (!model) throw new Error(`Provider "${provider.name}" has no model selected`);
  const fetchImpl = options.fetchImpl || fetch;
  const msgs = messages || [{ role: "user", content: prompt }];
  for (let round = 0; round < 4; round++) {
    const res = await fetchImpl(`${provider.baseUrl}/chat/completions`, {
      method: "POST", headers: headersFor(provider),
      signal: AbortSignal.timeout(options.timeoutMs || 300000),
      body: JSON.stringify({ model, messages: msgs, stream: true,
        ...(options.maxTokens ? { max_tokens: options.maxTokens } : {}),
        ...(tools?.length ? { tools, tool_choice: "auto" } : {}) }) });
    if (!res.ok) throw await providerError(res);
    let text = "", toolCalls = [];
    const ctype = res.headers.get?.("content-type") || "";
    if (ctype.includes("text/event-stream") && res.body) {
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      const byIndex = new Map();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        let i;
        while ((i = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
          if (!line.startsWith("data:")) continue;
          const data = line.slice(5).trim();
          if (data === "[DONE]") continue;
          let chunk; try { chunk = JSON.parse(data); } catch { continue; }
          if (chunk.error) throw new Error(chunk.error.message || "Provider stream error");
          const delta = chunk.choices?.[0]?.delta || {};
          if (delta.content) { text += delta.content; onChunk?.(delta.content); }
          for (const tc of delta.tool_calls || []) {
            const cur = byIndex.get(tc.index ?? 0) ||
              { id: tc.id || `call_${tc.index ?? 0}`, type: "function",
                function: { name: "", arguments: "" } };
            if (tc.id) cur.id = tc.id;
            if (tc.function?.name) cur.function.name += tc.function.name;
            if (tc.function?.arguments) cur.function.arguments += tc.function.arguments;
            byIndex.set(tc.index ?? 0, cur);
          }
        }
      }
      toolCalls = [...byIndex.values()].filter((t) => t.function.name);
    } else {
      const data = await res.json();
      const msg = data.choices?.[0]?.message || {};
      text = msg.content || "";
      toolCalls = msg.tool_calls || [];
      if (text) onChunk?.(text);
    }
    if (!toolCalls.length) return text.trim();
    if (!executeTool) {
      // Provider asked for tools but none are wired: surface it clearly.
      const names = toolCalls.map((t) => t.function.name).join(", ");
      return (text + `\n[Provider requested tool call: ${names} — no tools are enabled for this bot]`).trim();
    }
    msgs.push({ role: "assistant", content: text || null, tool_calls: toolCalls });
    for (const tc of toolCalls) {
      let args = {}; try { args = JSON.parse(tc.function.arguments || "{}"); } catch {}
      let result;
      try { result = await executeTool(tc.function.name, args); }
      catch (e) { result = `Tool error: ${e.message}`; }
      msgs.push({ role: "tool", tool_call_id: tc.id,
        content: typeof result === "string" ? result : JSON.stringify(result) });
    }
  }
  throw new Error("Provider tool-call loop exceeded 3 rounds");
}
