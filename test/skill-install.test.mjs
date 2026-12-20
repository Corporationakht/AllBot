import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { validateConfig } from "../src/config.mjs";
import { createAllBotServer } from "../src/server.mjs";
import { parseGitHubSource, parseTarGz, installGitHubSkills, loadInstalledSkills }
  from "../src/skill-install.mjs";

function tarEntry(name, content, type = "0", mode = 0o644) {
  const data = Buffer.from(content);
  const head = Buffer.alloc(512);
  head.write(name, 0, 100);
  head.write(mode.toString(8).padStart(7, "0") + "\0", 100);
  head.write(data.length.toString(8).padStart(11, "0") + "\0", 124);
  head.write("        ", 148);
  head[156] = type.charCodeAt(0);
  head.write("ustar\0", 257);
  let sum = 0; for (const b of head) sum += b;
  head.write(sum.toString(8).padStart(6, "0") + "\0 ", 148);
  const pad = Buffer.alloc(Math.ceil(data.length / 512) * 512 - data.length);
  return Buffer.concat([head, data, pad]);
}
const tarGz = (entries) => gzipSync(Buffer.concat([...entries, Buffer.alloc(1024)]));

const repoArchive = () => tarGz([
  tarEntry("skills-repo-main/README.md", "# Skills repo\n"),
  tarEntry("skills-repo-main/alpha/SKILL.md",
    "---\nname: Alpha Skill\ndescription: Does alpha things\n---\n# Alpha\nFollow alpha steps.\n"),
  tarEntry("skills-repo-main/beta/SKILL.md", "# Beta\nBeta instructions.\n"),
  tarEntry("skills-repo-main/beta/skill.json",
    JSON.stringify({ name: "Beta", description: "Beta skill", icon: "🧪", prompt: "Be beta.", tools: ["chat"] })),
  tarEntry("skills-repo-main/beta/run.sh", "#!/bin/sh\necho hi\n", "0", 0o755),
]);

function mockFetch(archive) {
  return async (url) => {
    const u = String(url);
    const json = (body) => ({ ok: true, status: 200, json: async () => body,
      text: async () => JSON.stringify(body) });
    if (u.endsWith("/repos/octo/skills-repo")) return json({ default_branch: "main" });
    if (u.includes("/commits/")) return json({ sha: "abc1234567890" });
    if (u.includes("codeload.github.com")) return { ok: true, status: 200,
      arrayBuffer: async () => archive.buffer.slice(archive.byteOffset, archive.byteOffset + archive.byteLength) };
    return { ok: false, status: 404, json: async () => ({}), text: async () => "nope" };
  };
}

test("parse GitHub source forms", () => {
  assert.deepEqual(parseGitHubSource({ source: "octo/skills-repo" }),
    { owner: "octo", repo: "skills-repo", branch: null, subfolder: "",
      source: "octo/skills-repo", url: "https://github.com/octo/skills-repo" });
  const tree = parseGitHubSource({ source: "https://github.com/octo/skills-repo/tree/dev/packs/alpha" });
  assert.equal(tree.branch, "dev"); assert.equal(tree.subfolder, "packs/alpha");
  assert.equal(parseGitHubSource({ source: "octo/skills-repo@dev" }).branch, "dev");
  assert.throws(() => parseGitHubSource({ source: "https://evil.example/octo/repo" }), /github\.com/);
});

test("archive validation rejects traversal and links", () => {
  assert.throws(() => parseTarGz(tarGz([tarEntry("../evil.txt", "x")])), /Unsafe path/);
  assert.throws(() => parseTarGz(tarGz([tarEntry("repo-main/link", "", "2")])), /link/);
});

test("install multi-skill repo: selection, scripts flagged, update, remove via API", async () => {
  const dir = mkdtempSync(join(tmpdir(), "allbot-skills-"));
  const skillsInstalledDir = join(dir, "skills-installed");
  const fetchImpl = mockFetch(repoArchive());

  const preview = await installGitHubSkills({ source: "octo/skills-repo" },
    { fetchImpl, skillsInstalledDir });
  assert.equal(preview.needsSelection, true);
  assert.deepEqual(preview.candidates.map((c) => c.path), ["alpha", "beta"]);
  assert.equal(preview.candidates[1].requiresApproval, true);
  assert.deepEqual(preview.candidates[1].scripts, ["run.sh"]);
  assert.equal(loadInstalledSkills({ skillsInstalledDir }).length, 0);

  const config = validateConfig({ bots: [
    { id: "chief", name: "Chief", engine: "mock", role: "Chief." },
    { id: "research", name: "Research", engine: "mock", role: "Research." }] });
  const server = createAllBotServer(config, { configPath: join(dir, "config.json"),
    dataDir: dir, skillsInstalledDir, fetchImpl });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (path, method = "GET", body) => {
    const res = await fetch(base + path, { method,
      headers: { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: res.status, text: await res.text() };
  };
  try {
    let r = await call("/api/skills/install", "POST",
      { source: "https://github.com/octo/skills-repo", selected: ["alpha", "beta"] });
    assert.match(r.text, /"stage":"downloading"/);
    assert.match(r.text, /"type":"done"/);
    let skills = JSON.parse((await call("/api/skills")).text);
    const alpha = skills.find((s) => s.name === "Alpha Skill");
    const beta = skills.find((s) => s.name === "Beta");
    assert.ok(alpha?.installed && beta?.installed);
    assert.equal(alpha.commit, "abc1234567890");
    assert.equal(alpha.source, "octo/skills-repo");
    assert.ok(existsSync(join(skillsInstalledDir, alpha.id, "SKILL.md")));

    // Markdown skill enables directly; script skill needs explicit approval.
    r = await call("/api/bots/chief/skills", "POST", { skills: [alpha.id] });
    assert.equal(r.status, 200);
    r = await call("/api/bots/chief/skills", "POST", { skills: [alpha.id, beta.id] });
    assert.equal(r.status, 403);
    assert.match(r.text, /run\.sh/);
    r = await call("/api/bots/chief/skills", "POST",
      { skills: [alpha.id, beta.id], approvedSkillIds: [beta.id] });
    assert.equal(r.status, 200);

    r = await call(`/api/skills/${beta.id}/update`, "POST", {});
    assert.match(r.text, /"type":"done"/);
    r = await call(`/api/skills/${beta.id}`, "DELETE");
    assert.equal(r.status, 200);
    skills = JSON.parse((await call("/api/skills")).text);
    assert.ok(!skills.some((s) => s.id === beta.id));
    const bots = JSON.parse((await call("/api/bots")).text);
    assert.ok(!bots[0].skills.includes(beta.id));
  } finally { server.close(); }
});

test("install single skill via subfolder URL", async () => {
  const dir = mkdtempSync(join(tmpdir(), "allbot-skills1-"));
  const out = await installGitHubSkills(
    { source: "https://github.com/octo/skills-repo/tree/main/alpha" },
    { fetchImpl: mockFetch(repoArchive()), skillsInstalledDir: dir });
  assert.equal(out.installed.length, 1);
  assert.equal(out.installed[0].name, "Alpha Skill");
  assert.equal(out.installed[0].requiresApproval, false);
});
