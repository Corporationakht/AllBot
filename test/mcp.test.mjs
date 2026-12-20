import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, readFileSync, existsSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createAllBotServer } from "../src/server.mjs";
import { parseMcpImport, testMcpServer, syncMcpConfigs } from "../src/mcp.mjs";

const MOCK = `
let buf="";
process.stdin.on("data",(d)=>{buf+=d;let i;
 while((i=buf.indexOf("\\n"))>=0){const line=buf.slice(0,i);buf=buf.slice(i+1);
  if(!line.trim())continue;const m=JSON.parse(line);
  const reply=(result)=>process.stdout.write(JSON.stringify({jsonrpc:"2.0",id:m.id,result})+"\\n");
  if(m.method==="initialize")reply({protocolVersion:"2025-03-26",capabilities:{},serverInfo:{name:"mock-mcp",version:"1"}});
  else if(m.method==="tools/list")reply({tools:[{name:"echo",description:"echo"}]});
  else if(m.method==="resources/list")reply({resources:[{uri:"mock://x",name:"x"}]});
  else if(m.method==="prompts/list")reply({prompts:[{name:"hi",description:"hi"}]});
  else if(m.id!=null)reply({});
 }});`;

test("mcp import parsing: standard, opencode, disabled by default", () => {
  const [a] = parseMcpImport('{"mcpServers":{"fetch":{"command":"uvx","args":["mcp-server-fetch"],"env":{"K":"v"}}}}');
  assert.equal(a.transport, "stdio"); assert.equal(a.enabled, false); assert.equal(a.approvedRun, false);
  const [b] = parseMcpImport({ mcp: { docs: { type: "remote", url: "https://example.com/mcp" } } });
  assert.equal(b.transport, "http");
  const [c] = parseMcpImport({ mcp: { fs: { type: "local", command: ["npx", "-y", "srv"] } } });
  assert.deepEqual([c.command, c.args], ["npx", ["-y", "srv"]]);
});

test("mcp stdio test against mock server lists tools/resources/prompts", async () => {
  const dir = mkdtempSync(join(tmpdir(), "allbot-mcp-"));
  const file = join(dir, "mock.mjs"); writeFileSync(file, MOCK);
  const r = await testMcpServer({ transport: "stdio", command: process.execPath, args: [file] });
  assert.equal(r.ok, true, r.error);
  assert.equal(r.serverInfo.name, "mock-mcp");
  assert.deepEqual(r.tools.map((t) => t.name), ["echo"]);
  assert.equal(r.resources[0].uri, "mock://x");
  assert.equal(r.prompts[0].name, "hi");
});

test("mcp sync merges engine configs, preserves user config, backs up", () => {
  const home = mkdtempSync(join(tmpdir(), "allbot-home-"));
  writeFileSync(join(home, ".claude.json"), JSON.stringify({
    theme: "dark", mcpServers: { mine: { command: "keep-me" }, fetch: { command: "old" } } }));
  const servers = [{ id: "fetch", name: "fetch", transport: "stdio", command: "uvx",
    args: ["mcp-server-fetch"], env: { TOKEN: "s3cret" }, enabled: true, approvedRun: true }];
  const bots = [{ id: "chief", engine: "claude-code", mcpServers: ["fetch"] },
    { id: "research", engine: "codex", mcpServers: ["fetch"] },
    { id: "x", engine: "ollama", mcpServers: ["fetch"] }];
  const r = syncMcpConfigs(servers, bots, { homeDir: home, managed: {} });
  const claude = JSON.parse(readFileSync(join(home, ".claude.json"), "utf8"));
  assert.equal(claude.theme, "dark");
  assert.equal(claude.mcpServers.mine.command, "keep-me");
  assert.equal(claude.mcpServers.fetch.command, "uvx");
  assert.ok(readdirSync(home).some((f) => f.includes(".allbot-backup-")));
  const toml = readFileSync(join(home, ".codex", "config.toml"), "utf8");
  assert.match(toml, /\[mcp_servers\.fetch\]/);
  assert.match(toml, /command = "uvx"/);
  assert.ok(r.results.some((x) => x.engine === "ollama" && !x.supported));
  // Deselect: managed entry removed, user entry kept.
  const r2 = syncMcpConfigs(servers, [{ id: "chief", engine: "claude-code", mcpServers: [] }],
    { homeDir: home, managed: r.managed });
  const claude2 = JSON.parse(readFileSync(join(home, ".claude.json"), "utf8"));
  assert.equal(claude2.mcpServers.fetch, undefined);
  assert.equal(claude2.mcpServers.mine.command, "keep-me");
  assert.deepEqual(r2.managed["claude-code"], []);
});

test("mcp API: catalog/import disabled, approval gate, assign + sync, secrets masked", async () => {
  const dir = mkdtempSync(join(tmpdir(), "allbot-mcp-api-"));
  const home = mkdtempSync(join(tmpdir(), "allbot-mcp-home-"));
  const mockFile = join(dir, "mock.mjs"); writeFileSync(mockFile, MOCK);
  const config = { timeoutMs: 5000, maxOutputBytes: 1048576, bots: [
    { id: "chief", name: "Chief", engine: "claude-code", role: "", workspace: join(dir, "w") },
    { id: "research", name: "Research", engine: "mock", role: "", workspace: join(dir, "w2") }] };
  const server = createAllBotServer(config, { dataDir: dir, configPath: join(dir, "config.json"),
    mcpHomeDir: home, env: {} });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (path, method = "GET", body) => {
    const r = await fetch(base + path, { method,
      headers: { "content-type": "application/json" },
      body: body ? JSON.stringify(body) : undefined });
    return { status: r.status, data: await r.json() };
  };
  try {
    let r = await call("/api/mcp/catalog/filesystem", "POST", {});
    assert.equal(r.status, 201); assert.equal(r.data.server.enabled, false);
    r = await call("/api/mcp/import", "POST", { json: JSON.stringify({ mcpServers: {
      mock: { command: process.execPath, args: [mockFile], env: { SECRET: "hide-me" } } } }) });
    assert.deepEqual(r.data.added, ["mock"]);
    assert.ok(!JSON.stringify(r.data).includes("hide-me"), "secret masked in API");
    // Test without approval is refused; with approval it runs the mock.
    r = await call("/api/mcp/mock/test", "POST", {});
    assert.equal(r.status, 403); assert.equal(r.data.approvalRequired, true);
    r = await call("/api/mcp/mock/test", "POST", { approved: true });
    assert.equal(r.data.test.ok, true, r.data.test.error);
    assert.deepEqual(r.data.test.tools.map((t) => t.name), ["echo"]);
    // Enable + assign to Chief, config synced to ~/.claude.json in fake home.
    r = await call("/api/mcp/mock", "PATCH", { enabled: true });
    assert.equal(r.data.server.enabled, true);
    r = await call("/api/bots/chief/mcp", "POST", { mcpServers: ["mock"] });
    assert.deepEqual(r.data.bot.mcpServers, ["mock"]);
    const claude = JSON.parse(readFileSync(join(home, ".claude.json"), "utf8"));
    assert.equal(claude.mcpServers.mock.command, process.execPath);
    r = await call("/api/mcp");
    assert.ok(r.data.engines.some((e) => e.engine === "claude-code" && e.supported));
    assert.ok(r.data.engines.some((e) => e.engine === "mock" && !e.supported));
    assert.ok(existsSync(join(dir, "allbot-store.json")));
  } finally { server.close(); }
});
