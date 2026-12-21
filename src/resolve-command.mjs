import { existsSync, readFileSync } from "node:fs";
import { delimiter, dirname, extname, isAbsolute, join } from "node:path";

const WIN_EXTS = [".exe", ".com", ".cmd", ".bat"];
const SHIM_TARGET = /"%~?dp0%?\\([^"]+?\.(?:c?js|mjs|exe))"/gi;

function shimTarget(text) {
  const hits = [...text.matchAll(SHIM_TARGET)].map((m) => m[1])
    .filter((p) => !/(^|\\)node\.exe$/i.test(p));
  return hits.at(-1) || null;
}

export function searchDirs(env = process.env, platform = process.platform) {
  const dirs = String(env.PATH || env.Path || "").split(delimiter).filter(Boolean);
  if (platform === "win32" && env.APPDATA) {
    const npmBin = join(env.APPDATA, "npm");
    if (!dirs.some((d) => d.toLowerCase() === npmBin.toLowerCase())) dirs.push(npmBin);
  }
  return dirs;
}

function findExecutable(name, env, platform) {
  for (const dir of searchDirs(env, platform)) {
    for (const ext of WIN_EXTS) {
      const file = join(dir, name + ext);
      if (existsSync(file)) return file;
    }
  }
  return null;
}

function nodeRunner(shimDir, env, platform) {
  const local = join(shimDir, "node.exe");
  if (existsSync(local)) return { file: local, env: {} };
  const system = findExecutable("node", env, platform);
  if (system && /\.exe$/i.test(system)) return { file: system, env: {} };
  if (process.versions.electron) return { file: process.execPath, env: { ELECTRON_RUN_AS_NODE: "1" } };
  return null;
}

export function resolveCommand(name, { env = process.env, platform = process.platform } = {}) {
  if (platform !== "win32") return { file: name, prefix: [], env: {} };
  const found = isAbsolute(name) ? (existsSync(name) ? name : null) : findExecutable(name, env, platform);
  if (!found) return null;
  const ext = extname(found).toLowerCase();
  if (ext === ".exe" || ext === ".com") return { file: found, prefix: [], env: {} };
  const rel = shimTarget(readFileSync(found, "utf8"));
  if (!rel) return { file: found, prefix: [], env: {}, unsupported: true };
  const target = join(dirname(found), ...rel.split("\\"));
  if (/\.exe$/i.test(target)) return { file: target, prefix: [], env: {} };
  const node = nodeRunner(dirname(found), env, platform);
  if (!node) return { file: found, prefix: [], env: {}, unsupported: true };
  return { file: node.file, prefix: [target], env: node.env };
}

export function resolveNpm({ env = process.env, platform = process.platform } = {}) {
  if (platform !== "win32") return { file: "npm", prefix: [], env: {} };
  const node = findExecutable("node", env, platform);
  if (!node || !/\.exe$/i.test(node)) return null;
  const cli = join(dirname(node), "node_modules", "npm", "bin", "npm-cli.js");
  return existsSync(cli) ? { file: node, prefix: [cli], env: {} } : null;
}
