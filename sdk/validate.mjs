#!/usr/bin/env node
// AllBot Plugin SDK validator (feature 8).
// Usage: node sdk/validate.mjs <plugin-dir> [more-dirs...]
// Exit 0 = valid, 1 = problems found (printed one per line).
import { existsSync, readFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const ID_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const SEMVER_RE = /^\d+\.\d+\.\d+(-[\w.]+)?$/;
const ACTION_RE = /^[a-z][a-z0-9_]*$/;

export function validatePlugin(dir) {
  const errors = [];
  const root = resolve(dir);
  const manifestPath = join(root, "plugin.json");
  if (!existsSync(manifestPath)) return { ok: false, errors: ["plugin.json is missing"] };
  let m;
  try { m = JSON.parse(readFileSync(manifestPath, "utf8")); }
  catch (e) { return { ok: false, errors: [`plugin.json is not valid JSON: ${e.message}`] }; }

  if (!ID_RE.test(m.id || "")) errors.push("id must be kebab-case (a-z, 0-9, dashes)");
  if (m.id && m.id !== basename(root)) {
    errors.push(`id "${m.id}" must match the folder name "${basename(root)}"`);
  }
  if (!["connector", "skill"].includes(m.type)) errors.push('type must be "connector" or "skill"');
  if (!String(m.name || "").trim()) errors.push("name is required");
  if (!String(m.description || "").trim()) errors.push("description is required");
  if (!SEMVER_RE.test(m.version || "")) errors.push("version must be semver (e.g. 1.0.0)");
  if (m.permissions !== undefined &&
      (!Array.isArray(m.permissions) || m.permissions.some((p) => typeof p !== "string"))) {
    errors.push("permissions must be an array of strings");
  }

  if (m.type === "connector") {
    if (!String(m.entry || "").trim()) errors.push("connector needs an entry file (e.g. index.mjs)");
    else if (m.entry.includes("..") || m.entry.startsWith("/")) {
      errors.push("entry must be a relative path inside the plugin folder");
    } else if (!existsSync(join(root, m.entry))) errors.push(`entry file not found: ${m.entry}`);
    if (!Array.isArray(m.actions) || !m.actions.length) {
      errors.push("connector needs a non-empty actions array");
    } else {
      for (const a of m.actions) {
        if (!ACTION_RE.test(a?.name || "")) errors.push(`action name invalid: ${JSON.stringify(a?.name)}`);
        if (!String(a?.description || "").trim()) errors.push(`action "${a?.name}" needs a description`);
      }
      const names = m.actions.map((a) => a.name);
      if (new Set(names).size !== names.length) errors.push("action names must be unique");
    }
  }
  if (m.type === "skill") {
    const skillMd = join(root, "SKILL.md");
    if (!existsSync(skillMd)) errors.push("skill needs SKILL.md");
    else if (!readFileSync(skillMd, "utf8").trim()) errors.push("SKILL.md is empty");
    if (!String(m.prompt || "").trim()) errors.push("skill needs a prompt (injected into the bot)");
    if (m.tools !== undefined && !Array.isArray(m.tools)) errors.push("tools must be an array");
  }
  return { ok: errors.length === 0, errors, manifest: m };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dirs = process.argv.slice(2);
  if (!dirs.length) {
    console.error("Usage: node sdk/validate.mjs <plugin-dir> [...]");
    process.exit(2);
  }
  let failed = false;
  for (const dir of dirs) {
    const { ok, errors } = validatePlugin(dir);
    if (ok) console.log(`✅ ${dir}`);
    else { failed = true; console.log(`❌ ${dir}`); errors.forEach((e) => console.log(`   - ${e}`)); }
  }
  process.exit(failed ? 1 : 0);
}
