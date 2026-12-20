import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createAllBotServer } from "../src/server.mjs";
import { runProviderChat, testProvider, PROVIDER_PRESETS } from "../src/providers.mjs";

const sse = (chunks) => new Response(
  chunks.map((c) => `data: ${JSON.stringify(c)}\n\n`).join("") + "data: [DONE]\n\n",
  { headers: { "content-type": "text/event-stream" } });

function mockFetch(calls = []) {
  return async (url, opts = {}) => {
    calls.push({ url, opts });
    if (String(url).endsWith("/models"))
      return Response.json({ data: [{ id: "mock-large" }, { id: "mock-small" }] });
    if (String(url).endsWith("/chat/completions")) {
      const body = JSON.parse(opts.body);
      if (body.messages.some((m) => m.role === "tool"))
        return sse([{ choices: [{ delta: { content: "tool result received" } }] }]);
      if (body.tools?.length)
        return sse([{ choices: [{ delta: { tool_calls: [{ index: 0, id: "call_1",
          function: { name: "echo", arguments: '{"text":"hi"}' } }] } }] }]);
      return sse([
        { choices: [{ delta: { content: `hello from ${body.model} ` } }] },
        { choices: [{ delta: { content: "(streamed)" } }] }]);
    }
    return new Response("not found", { status: 404 });
  };
}

test("provider presets include openrouter, 9router, freellm, ollama", () => {
  const ids = PROVIDER_PRESETS.map((p) => p.id);
  for (const id of ["openrouter", "9router", "freellm", "ollama", "custom"])
    assert.ok(ids.includes(id), id);
});

test("provider test lists models; streaming chat; tool calling loop", async () => {
  const provider = { id: "mock", name: "Mock", baseUrl: "https://mock.local/v1",
    apiKey: "secret-key-1234", defaultModel: "mock-small", headers: {}, enabled: true };
  const calls = [];
  const t = await testProvider(provider, { fetchImpl: mockFetch(calls) });
  assert.equal(t.ok, true);
  assert.deepEqual(t.models, ["mock-large", "mock-small"]);
  assert.equal(calls[0].opts.headers.authorization, "Bearer secret-key-1234");
  const chunks = [];
  const text = await runProviderChat(provider,
    { prompt: "hi", fetchImpl: mockFetch(), onChunk: (c) => chunks.push(c) });
  assert.equal(text, "hello from mock-small (streamed)");
  assert.equal(chunks.length, 2);
  const toolText = await runProviderChat(provider, { prompt: "use tool",
    fetchImpl: mockFetch(),
    tools: [{ type: "function", function: { name: "echo", parameters: { type: "object" } } }],
    executeTool: async (name, args) => `${name}:${args.text}` });
  assert.equal(toolText, "tool result received");
});

test("provider API: CRUD, masked key, assign per bot, chat via provider, fallback", async () => {
  const dir = mkdtempSync(join(tmpdir(), "allbot-prov-"));
  const config = { timeoutMs: 5000, maxOutputBytes: 1048576, bots: [
    { id: "chief", name: "Chief", engine: "mock", role: "", workspace: join(dir, "w") },
    { id: "research", name: "Research", engine: "mock", role: "", workspace: join(dir, "w2") }] };
  const server = createAllBotServer(config, { dataDir: dir,
    configPath: join(dir, "config.json"), env: {}, fetchImpl: mockFetch() });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (path, method = "GET", body) => {
    const r = await fetch(base + path, { method,
      headers: { "content-type": "application/json" },
      body: body ? JSON.stringify(body) : undefined });
    return { status: r.status, data: await r.json() };
  };
  try {
    let r = await call("/api/providers", "POST", { name: "OpenRouter",
      baseUrl: "https://mock.local/v1", apiKey: "sk-secret-9999", defaultModel: "mock-small" });
    assert.equal(r.status, 201);
    assert.equal(r.data.provider.apiKeyHint, "••••9999");
    assert.ok(!JSON.stringify(r.data).includes("sk-secret-9999"), "key masked");
    r = await call("/api/providers/openrouter/test", "POST", {});
    assert.equal(r.data.test.ok, true);
    assert.deepEqual(r.data.provider.models, ["mock-large", "mock-small"]);
    r = await call("/api/bots/research/provider", "POST",
      { providerId: "openrouter", providerModel: "mock-large" });
    assert.equal(r.data.bot.providerId, "openrouter");
    // Chat to Research streams from the provider, not the mock engine.
    const chat = await fetch(`${base}/api/bots/research/chat`, { method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ message: "halo" }) });
    const lines = (await chat.text()).trim().split("\n").map((l) => JSON.parse(l));
    assert.equal(lines.at(-1).type, "done");
    assert.match(lines.at(-1).text, /hello from mock-large/);
    // Backup export contains no provider key.
    r = await call("/api/backup/export");
    assert.ok(!JSON.stringify(r.data).includes("sk-secret-9999"));
    // Store file holding the key is mode 0600.
    assert.equal(statSync(join(dir, "allbot-store.json")).mode & 0o777, 0o600);
    assert.ok(readFileSync(join(dir, "allbot-store.json"), "utf8").includes("sk-secret-9999"));
    // Disable + delete returns bot to CLI engine.
    r = await call("/api/providers/openrouter", "PATCH", { enabled: false });
    assert.equal(r.data.provider.enabled, false);
    r = await call("/api/providers/openrouter", "DELETE");
    assert.equal(r.data.ok, true);
    assert.equal(r.data.bots.find((b) => b.id === "research").providerId, "");
  } finally { server.close(); }
});
