import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, posix } from "node:path";
import { gunzipSync } from "node:zlib";
import { randomUUID } from "node:crypto";
import { ROOT } from "./config.mjs";

export const SKILL_LIMITS = {
  compressedBytes: 10 * 1024 * 1024,
  uncompressedBytes: 25 * 1024 * 1024,
  fileBytes: 2 * 1024 * 1024,
  files: 500,
};
const SCRIPT_EXT = new Set([".sh", ".bash", ".zsh", ".js", ".mjs", ".cjs", ".py", ".rb", ".pl", ".ps1", ".bat", ".cmd"]);
export const slug = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);

export function parseGitHubSource(input = {}) {
  const raw = String(input.source || input.url || input.repo || "").trim();
  if (!raw) throw new Error("GitHub repo is required (owner/repo or a github.com URL)");
  let owner, repo, branch = String(input.branch || "").trim(), subfolder = String(input.subfolder || input.path || "").trim();
  const short = raw.match(/^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?(?:@(.+))?$/);
  if (short && !raw.includes("://")) {
    [, owner, repo] = short;
    if (!branch && short[3]) branch = short[3];
  } else {
    let url;
    try { url = new URL(raw.startsWith("git@github.com:") ? `https://github.com/${raw.slice(15)}` : raw); }
    catch { throw new Error("Invalid GitHub repo/URL"); }
    if (!["github.com", "www.github.com"].includes(url.hostname)) throw new Error("Only github.com repos are supported");
    const parts = url.pathname.split("/").filter(Boolean).map(decodeURIComponent);
    if (parts.length < 2) throw new Error("GitHub URL must contain owner/repo");
    [owner, repo] = parts; repo = repo.replace(/\.git$/, "");
    if (parts[2] === "tree" && parts[3]) {
      if (!branch) branch = parts[3];
      if (!subfolder) subfolder = parts.slice(4).join("/");
    } else if (parts.length > 2 && !subfolder) {
      throw new Error("Use a repo URL or a /tree/<branch>/<subfolder> URL");
    }
    if (!branch && url.hash.length > 1) branch = decodeURIComponent(url.hash.slice(1));
  }
  if (!/^[A-Za-z0-9_.-]+$/.test(owner) || !/^[A-Za-z0-9_.-]+$/.test(repo)) throw new Error("Invalid GitHub owner/repo");
  subfolder = subfolder.replace(/^\/+|\/+$/g, "");
  if (subfolder.split("/").some((p) => p === ".." || p === ".")) throw new Error("Invalid subfolder");
  return { owner, repo, branch: branch || null, subfolder,
    source: `${owner}/${repo}`, url: `https://github.com/${owner}/${repo}` };
}

function tarString(buf, start, len) {
  return buf.subarray(start, start + len).toString("utf8").replace(/\0.*$/s, "").trim();
}
function tarNumber(buf, start, len) {
  const first = buf[start];
  if (first & 0x80) { // base-256
    let n = first & 0x7f;
    for (let i = start + 1; i < start + len; i++) n = n * 256 + buf[i];
    return n;
  }
  const s = tarString(buf, start, len);
  return s ? parseInt(s, 8) : 0;
}
export function parseTarGz(buffer, limits = SKILL_LIMITS) {
  if (buffer.length > limits.compressedBytes) throw new Error(`Archive over ${limits.compressedBytes} bytes`);
  let tar;
  try { tar = gunzipSync(buffer, { maxOutputLength: limits.uncompressedBytes + 1024 * 1024 }); }
  catch (e) { throw new Error(`Invalid or oversized .tar.gz archive: ${e.message}`); }
  if (tar.length > limits.uncompressedBytes) throw new Error("Archive expands too large");
  const entries = []; let longName = null;
  for (let off = 0; off + 512 <= tar.length;) {
    const head = tar.subarray(off, off + 512);
    if (head.every((b) => b === 0)) break;
    const name0 = tarString(head, 0, 100);
    const prefix = tarString(head, 345, 155);
    const name = longName || (prefix ? `${prefix}/${name0}` : name0);
    longName = null;
    const size = tarNumber(head, 124, 12);
    const mode = tarNumber(head, 100, 8);
    const type = String.fromCharCode(head[156] || 48);
    const dataStart = off + 512;
    if (dataStart + size > tar.length) throw new Error("Truncated archive");
    const data = tar.subarray(dataStart, dataStart + size);
    off = dataStart + Math.ceil(size / 512) * 512;
    if (type === "L") { longName = data.toString("utf8").replace(/\0.*$/s, ""); continue; }
    if (type === "x" || type === "g") continue; // pax metadata
    if (type === "1" || type === "2") throw new Error(`Archive contains a link (${name}); links are not allowed in skills`);
    if (!["0", "\0", "5"].includes(type)) continue;
    const clean = name.replace(/\\/g, "/").replace(/^\.\//, "");
    if (!clean || clean.startsWith("/") || clean.split("/").some((p) => p === "..")) {
      throw new Error(`Unsafe path in archive: ${name}`);
    }
    if (type === "5") continue;
    if (size > limits.fileBytes) throw new Error(`File too large in archive: ${clean}`);
    entries.push({ path: clean, data: Buffer.from(data), mode });
    if (entries.length > limits.files) throw new Error(`Archive has over ${limits.files} files`);
  }
  if (!entries.length) throw new Error("Archive contains no files");
  return entries;
}

function frontmatter(md) {
  const m = String(md).match(/^---\n([\s\S]*?)\n---/);
  const out = {};
  if (m) for (const line of m[1].split("\n")) {
    const kv = line.match(/^([A-Za-z_-]+):\s*"?([^"]*)"?\s*$/);
    if (kv) out[kv[1]] = kv[2].trim();
  }
  return out;
}
const isScript = (e) => SCRIPT_EXT.has(posix.extname(e.path).toLowerCase()) || (e.mode & 0o111) !== 0;

export function discoverSkills(entries, subfolder = "") {
  // Strip the GitHub archive root folder (repo-branch/).
  const roots = new Set(entries.map((e) => e.path.split("/")[0]));
  const strip = roots.size === 1 ? `${[...roots][0]}/` : "";
  const files = entries.map((e) => ({ ...e, rel: e.path.startsWith(strip) ? e.path.slice(strip.length) : e.path }))
    .filter((e) => e.rel && (!subfolder || e.rel === subfolder || e.rel.startsWith(`${subfolder}/`)));
  if (!files.length) throw new Error(subfolder ? `Subfolder not found in repo: ${subfolder}` : "Repo is empty");
  const byDir = new Map();
  for (const f of files) {
    const dir = posix.dirname(f.rel) === "." ? "" : posix.dirname(f.rel);
    if (!byDir.has(dir)) byDir.set(dir, []);
    byDir.get(dir).push(f);
  }
  const candidates = [];
  for (const [dir, dirFiles] of byDir) {
    const skillMd = dirFiles.find((f) => /^skill\.md$/i.test(posix.basename(f.rel)));
    const readme = dirFiles.find((f) => /^readme\.md$/i.test(posix.basename(f.rel)));
    const metaFile = dirFiles.find((f) => posix.basename(f.rel) === "skill.json");
    if (!skillMd && !(metaFile && readme)) continue;
    // A parent skill owns nested files; nested skill dirs are separate candidates,
    // so only claim files not inside a deeper candidate later. Keep all files under dir
    // minus deeper SKILL.md dirs at install time via candidate paths.
    const md = (skillMd || readme).data.toString("utf8");
    const fm = frontmatter(md);
    let meta = {};
    if (metaFile) {
      try { meta = JSON.parse(metaFile.data.toString("utf8")); }
      catch { throw new Error(`Invalid skill.json in ${dir || "repo root"}`); }
    }
    const heading = (md.match(/^#\s+(.+)$/m) || [])[1]?.trim();
    const name = meta.name || fm.name || heading || posix.basename(dir) || "Skill";
    const under = files.filter((f) => !dir || f.rel.startsWith(`${dir}/`));
    const scripts = under.filter(isScript).map((f) => dir ? f.rel.slice(dir.length + 1) : f.rel);
    candidates.push({
      path: dir, name,
      description: meta.description || fm.description || "",
      icon: meta.icon || "🎒", tools: Array.isArray(meta.tools) ? meta.tools.map(String) : [],
      prompt: meta.prompt || md, files: under, scripts,
      requiresApproval: scripts.length > 0,
    });
  }
  if (!candidates.length) throw new Error("No skill found: expected a folder with SKILL.md (or skill.json + README.md)");
  // Prefer the shallowest skill when a parent contains nested examples only if
  // the user pointed at that exact folder; otherwise return all for choosing.
  return candidates.sort((a, b) => a.path.localeCompare(b.path));
}

async function fetchJson(fetchImpl, url) {
  const r = await fetchImpl(url, { headers: { accept: "application/vnd.github+json", "user-agent": "AllBot" },
    signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`GitHub HTTP ${r.status}`);
  return r.json();
}

export async function downloadRepo(source, fetchImpl = fetch, onProgress = () => {}) {
  let { owner, repo, branch } = source;
  if (!branch) {
    onProgress({ stage: "resolving", message: `Finding default branch of ${owner}/${repo}…` });
    branch = (await fetchJson(fetchImpl, `https://api.github.com/repos/${owner}/${repo}`)).default_branch || "main";
  }
  let commit = null;
  try {
    commit = (await fetchJson(fetchImpl,
      `https://api.github.com/repos/${owner}/${repo}/commits/${encodeURIComponent(branch)}`)).sha || null;
  } catch { /* archive download is the source of truth */ }
  onProgress({ stage: "downloading", message: `Downloading ${owner}/${repo}@${branch}…` });
  const url = `https://codeload.github.com/${owner}/${repo}/tar.gz/refs/heads/${branch.split("/").map(encodeURIComponent).join("/")}`;
  const r = await fetchImpl(url, { headers: { "user-agent": "AllBot" }, signal: AbortSignal.timeout(60000) });
  if (!r.ok) throw new Error(`Download failed: GitHub HTTP ${r.status} (repo/branch public?)`);
  const buf = Buffer.from(await r.arrayBuffer());
  onProgress({ stage: "validating", message: `Validating archive (${Math.round(buf.length / 1024)} KB)…` });
  return { entries: parseTarGz(buf), branch, commit };
}

export function installedSkillsDir(options = {}) {
  return options.skillsInstalledDir || process.env.ALLBOT_SKILLS_DIR || join(ROOT, "skills-installed");
}

export async function installGitHubSkills(input, options = {}) {
  const onProgress = options.onProgress || (() => {});
  const source = parseGitHubSource(input);
  const { entries, branch, commit } = await downloadRepo(source, options.fetchImpl || fetch, onProgress);
  const candidates = discoverSkills(entries, source.subfolder);
  const publicCandidate = ({ files, prompt, ...rest }) => ({ ...rest, fileCount: files.length });
  if (input.dryRun) return { source: { ...source, branch, commit }, candidates: candidates.map(publicCandidate) };
  let selected = candidates;
  if (Array.isArray(input.selected) && input.selected.length) {
    selected = candidates.filter((c) => input.selected.includes(c.path));
    if (!selected.length) throw new Error("Selected skill folder not found in repo");
  } else if (candidates.length > 1 && !source.subfolder) {
    return { needsSelection: true, source: { ...source, branch, commit },
      candidates: candidates.map(publicCandidate) };
  }
  const base = installedSkillsDir(options);
  mkdirSync(base, { recursive: true });
  const installed = [];
  for (const cand of selected) {
    const id = slug(`${source.owner}-${source.repo}-${cand.path ? posix.basename(cand.path) : cand.name}`) || slug(cand.name);
    onProgress({ stage: "installing", message: `Installing ${cand.name}…` });
    const tmp = join(base, `.tmp-${id}-${randomUUID().slice(0, 8)}`);
    const dest = join(base, id);
    try {
      // Exclude files belonging to deeper nested skills.
      const deeper = candidates.filter((c) => c !== cand && c.path.startsWith(cand.path ? `${cand.path}/` : ""));
      const own = cand.files.filter((f) => !deeper.some((d) => f.rel.startsWith(`${d.path}/`)));
      for (const f of own) {
        const rel = cand.path ? f.rel.slice(cand.path.length + 1) : f.rel;
        if (!rel || rel.split("/").some((p) => p === "..")) continue;
        const target = join(tmp, rel);
        mkdirSync(dirname(target), { recursive: true });
        writeFileSync(target, f.data);
      }
      const record = { id, name: cand.name, description: cand.description, icon: cand.icon,
        tools: cand.tools, source: source.source, sourceUrl: source.url, branch,
        subfolder: cand.path, commit, installedAt: new Date().toISOString(),
        scripts: cand.scripts, requiresApproval: cand.requiresApproval };
      writeFileSync(join(tmp, ".allbot-skill.json"), JSON.stringify(record, null, 2) + "\n");
      rmSync(dest, { recursive: true, force: true });
      renameSync(tmp, dest);
      installed.push(record);
    } finally { rmSync(tmp, { recursive: true, force: true }); }
  }
  onProgress({ stage: "done", message: `Installed ${installed.map((s) => s.name).join(", ")}` });
  return { installed, source: { ...source, branch, commit } };
}

export function loadInstalledSkills(options = {}) {
  const base = installedSkillsDir(options);
  if (!existsSync(base)) return [];
  const out = [];
  for (const name of readdirSync(base, { withFileTypes: true }).filter((d) => d.isDirectory() && !d.name.startsWith("."))) {
    const dir = join(base, name.name);
    const recordPath = join(dir, ".allbot-skill.json");
    if (!existsSync(recordPath)) continue;
    try {
      const record = JSON.parse(readFileSync(recordPath, "utf8"));
      const mdPath = ["SKILL.md", "skill.md", "README.md"].map((f) => join(dir, f)).find(existsSync);
      const metaPath = join(dir, "skill.json");
      const meta = existsSync(metaPath) ? JSON.parse(readFileSync(metaPath, "utf8")) : {};
      out.push({ ...record, installed: true,
        prompt: meta.prompt || (mdPath ? readFileSync(mdPath, "utf8") : "") });
    } catch { /* skip broken installed skill */ }
  }
  return out;
}

export function removeInstalledSkill(id, options = {}) {
  if (!/^[a-z0-9-]+$/.test(id || "")) throw new Error("Invalid skill id");
  const dest = join(installedSkillsDir(options), id);
  if (!existsSync(join(dest, ".allbot-skill.json"))) throw new Error("Installed skill not found");
  rmSync(dest, { recursive: true, force: true });
  return { ok: true, id };
}

export async function updateInstalledSkill(id, options = {}) {
  const skill = loadInstalledSkills(options).find((s) => s.id === id);
  if (!skill) throw new Error("Installed skill not found");
  return installGitHubSkills(
    { source: skill.source, branch: skill.branch, subfolder: skill.subfolder || undefined,
      selected: [skill.subfolder || ""] },
    options);
}
