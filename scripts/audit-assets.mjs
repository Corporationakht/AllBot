#!/usr/bin/env node
// Asset size audit (feature 10): lists public/ files by size with gzip
// estimates, flags anything over budget, and totals the initial page load
// (index.html + style.css + deferred JS) vs lazy-loaded extras.
// Usage: node scripts/audit-assets.mjs [--json]
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { gzipSync } from "node:zlib";
import { pathToFileURL } from "node:url";

export const INITIAL = ["index.html", "style.css", "i18n.js", "app.js",
  "features.js", "platform.js"];
export const LAZY = ["extras.js", "extras-lib.js", "crypto-sync.js"];
export const BUDGET_BYTES = 120 * 1024; // per file, raw

export function auditAssets(publicDir = join(process.cwd(), "public")) {
  const files = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else {
        const data = readFileSync(path);
        files.push({ file: relative(publicDir, path), bytes: data.length,
          gzipBytes: gzipSync(data).length, overBudget: data.length > BUDGET_BYTES });
      }
    }
  };
  walk(publicDir);
  files.sort((a, b) => b.bytes - a.bytes);
  const sum = (names) => files.filter((f) => names.includes(f.file))
    .reduce((acc, f) => ({ bytes: acc.bytes + f.bytes, gzipBytes: acc.gzipBytes + f.gzipBytes }),
      { bytes: 0, gzipBytes: 0 });
  return { files, initial: sum(INITIAL), lazy: sum(LAZY),
    total: sum(files.map((f) => f.file)) };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
  const report = auditAssets(join(import.meta.dirname, "..", "public"));
  if (process.argv.includes("--json")) { console.log(JSON.stringify(report, null, 2)); }
  else {
    for (const f of report.files) {
      console.log(`${kb(f.bytes).padStart(9)}  gzip ${kb(f.gzipBytes).padStart(9)}  ${f.file}${f.overBudget ? "  ⚠️ over budget" : ""}`);
    }
    console.log(`\nInitial load (html+css+deferred js): ${kb(report.initial.bytes)} raw, ${kb(report.initial.gzipBytes)} gzip`);
    console.log(`Lazy extras (voice/screen/e2ee/api/analytics): ${kb(report.lazy.bytes)} raw, ${kb(report.lazy.gzipBytes)} gzip — only on first use`);
    console.log(`All public assets: ${kb(report.total.bytes)} raw`);
  }
  if (report.files.some((f) => f.overBudget)) process.exit(1);
}
