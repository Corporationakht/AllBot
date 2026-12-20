#!/usr/bin/env node
// AllBot release helper — zero dependencies, Node >= 20.
//
// Builds a source tarball of the repo with the system `tar`, writes a
// SHA-256 checksum next to it, and drafts release notes from `git log`.
//
//   node scripts/release.mjs --dry-run          # print the plan, write nothing
//   node scripts/release.mjs                    # version from package.json
//   node scripts/release.mjs --version 0.2.0
//   node scripts/release.mjs --since v0.1.0     # changelog range start
//   node scripts/release.mjs --out /tmp/rel     # output dir (default dist-release/)
//   node scripts/release.mjs --update-changelog # also insert a section into CHANGELOG.md
//
// Secrets/user state are always excluded: .env*, the real
// config/allbot.config.json, everything under data/, node_modules/,
// desktop/dist/, Android build output and *.apk. The output folder gets
// a "*" .gitignore so artifacts are never committed by accident.
//
// Requires `tar` on PATH (Linux/macOS built in; Windows 10+ ships
// bsdtar as tar.exe). GNU tar additionally gets a versioned top folder
// (allbot-<version>/) and reproducible owner/mtime; bsdtar archives
// the tree as-is. `git` is optional — without it the notes say so.
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

function parseArgs(argv) {
  const opts = { dryRun: false, updateChangelog: false, version: null, since: null, out: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--dry-run") opts.dryRun = true;
    else if (a === "--update-changelog") opts.updateChangelog = true;
    else if (a === "--version") opts.version = argv[++i];
    else if (a === "--since") opts.since = argv[++i];
    else if (a === "--out") opts.out = argv[++i];
    else if (a === "--help" || a === "-h") {
      console.log("Usage: node scripts/release.mjs [--dry-run] [--version X.Y.Z] [--since <git-ref>] [--out <dir>] [--update-changelog]");
      process.exit(0);
    } else {
      console.error(`Unknown argument: ${a} (try --help)`);
      process.exit(2);
    }
  }
  return opts;
}

function git(args) {
  try {
    return execFileSync("git", args, { cwd: ROOT, encoding: "utf8" }).trim();
  } catch {
    return null;
  }
}

function changelogNotes(since) {
  const lastTag = since || git(["describe", "--tags", "--abbrev=0"]);
  const range = lastTag ? `${lastTag}..HEAD` : null;
  let log = range
    ? git(["log", "--date=short", "--pretty=format:%h%x09%ad%x09%s", range])
    : null;
  let heading = range ? `Changes since ${lastTag}` : "Recent changes";
  if (!log) {
    // No tag, empty range (tag == HEAD), or no git: fall back to recent history.
    log = git(["log", "-n", "50", "--date=short", "--pretty=format:%h%x09%ad%x09%s"]);
    heading = range ? `Changes (no commits since ${lastTag}; showing recent history)` : "Recent changes";
  }
  if (!log) {
    return { heading, lines: ["- (git history unavailable — write the notes by hand)"] };
  }
  const lines = log.split("\n").map((row) => {
    const [hash, date, ...rest] = row.split("\t");
    return `- ${rest.join("\t")} (${hash}, ${date})`;
  });
  return { heading, lines };
}

function excludePatterns(outDir) {
  const patterns = [
    "./.git",
    "./node_modules",
    "./desktop/node_modules",
    "./desktop/dist",
    "./dist-release",
    "./data/*",
    "./config/allbot.config.json",
    "./.env",
    "./android/.gradle",
    "./android/app/build",
    "./android/build",
    "./android/local.properties",
    "*.apk",
    "*.log",
  ];
  // Any other .env.* file (but keep the shipped .env.example) and any
  // non-example config JSON are treated as secrets and excluded by name.
  for (const name of readdirSync(ROOT)) {
    if (name.startsWith(".env.") && name !== ".env.example") patterns.push(`./${name}`);
  }
  const configDir = join(ROOT, "config");
  if (existsSync(configDir)) {
    for (const name of readdirSync(configDir)) {
      if (name.endsWith(".json") && !name.endsWith(".example.json")) {
        patterns.push(`./config/${name}`);
      }
    }
  }
  // Never archive the output folder into itself.
  const relOut = relative(ROOT, outDir).split(sep).join("/");
  if (relOut && !relOut.startsWith("..")) patterns.push(`./${relOut}`);
  return [...new Set(patterns)];
}

function sha256File(path) {
  return new Promise((resolveHash, reject) => {
    const hash = createHash("sha256");
    createReadStream(path)
      .on("data", (chunk) => hash.update(chunk))
      .on("end", () => resolveHash(hash.digest("hex")))
      .on("error", reject);
  });
}

function updateChangelog(version, notes) {
  const path = join(ROOT, "CHANGELOG.md");
  const today = new Date().toISOString().slice(0, 10);
  const section = `## [${version}] - ${today}\n\n### ${notes.heading}\n\n${notes.lines.join("\n")}\n\n`;
  let text = existsSync(path)
    ? readFileSync(path, "utf8")
    : "# Changelog\n\nAll notable changes to AllBot are documented here.\n\n## [Unreleased]\n\n";
  if (text.includes(`## [${version}]`)) {
    console.log(`CHANGELOG.md already has a [${version}] section — left untouched.`);
    return;
  }
  // Insert before the first released-version section (i.e. after Unreleased).
  const idx = text.search(/\n## \[(?!Unreleased\])/);
  text = idx === -1 ? text + section : text.slice(0, idx + 1) + section + text.slice(idx + 1);
  writeFileSync(path, text);
  console.log(`CHANGELOG.md: inserted [${version}] section.`);
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));

  const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
  const version = String(opts.version || pkg.version || "").replace(/^v/, "");
  if (!/^\d+\.\d+\.\d+([-.][0-9A-Za-z.-]+)?$/.test(version)) {
    console.error(`Invalid version "${version}" — expected X.Y.Z (from --version or package.json).`);
    process.exit(2);
  }

  const tarCheck = spawnSync("tar", ["--version"], { encoding: "utf8" });
  if (tarCheck.error || tarCheck.status !== 0) {
    console.error("`tar` not found on PATH. Install GNU tar (Linux/macOS: built in; Windows: tar.exe ships with Windows 10+).");
    process.exit(1);
  }
  const isGnuTar = /gnu tar/i.test(`${tarCheck.stdout || ""}${tarCheck.stderr || ""}`);

  const outDir = opts.out ? resolve(process.cwd(), opts.out) : join(ROOT, "dist-release");
  const tarballName = `allbot-${version}.tar.gz`;
  const tarball = join(outDir, tarballName);
  const notes = changelogNotes(opts.since);
  const excludes = excludePatterns(outDir);

  const tarArgs = ["-czf", tarball, ...excludes.map((p) => `--exclude=${p}`)];
  if (isGnuTar) {
    tarArgs.push(
      `--transform=s,^\\./,allbot-${version}/,`,
      "--sort=name",
      "--owner=0",
      "--group=0",
      "--numeric-owner",
    );
    const commitDate = git(["log", "-1", "--format=%cI"]);
    if (commitDate) tarArgs.push(`--mtime=${commitDate}`);
  }
  tarArgs.push("-C", ROOT, ".");

  console.log(`AllBot release ${version}${opts.dryRun ? " (dry run — nothing will be written)" : ""}`);
  console.log(`  tarball : ${tarball}`);
  console.log(`  tar     : ${isGnuTar ? "GNU tar (versioned top folder, reproducible metadata)" : "bsdtar/other (tree archived as-is)"}`);
  console.log(`  excludes: ${excludes.join(", ")}`);
  console.log(`  notes   : ${notes.heading} (${notes.lines.length} entries)`);
  console.log(`  command : tar ${tarArgs.join(" ")}`);

  if (opts.dryRun) {
    console.log("\nRelease notes preview:\n");
    console.log(`## [${version}]\n\n### ${notes.heading}\n\n${notes.lines.join("\n")}`);
    console.log("\nDry run OK. Re-run without --dry-run to build the tarball + checksum.");
    return;
  }

  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, ".gitignore"), "*\n");

  const tarRun = spawnSync("tar", tarArgs, { encoding: "utf8" });
  if (tarRun.error || tarRun.status !== 0) {
    console.error(`tar failed: ${tarRun.stderr || tarRun.error?.message || "unknown error"}`);
    process.exit(1);
  }

  const digest = await sha256File(tarball);
  writeFileSync(`${tarball}.sha256`, `${digest}  ${tarballName}\n`);

  const notesPath = join(outDir, `allbot-${version}-notes.md`);
  writeFileSync(
    notesPath,
    `# AllBot ${version}\n\n## ${notes.heading}\n\n${notes.lines.join("\n")}\n\n` +
      `## Verify the download\n\n\`\`\`sh\nsha256sum -c ${tarballName}.sha256\n\`\`\`\n`,
  );

  if (opts.updateChangelog) updateChangelog(version, notes);

  console.log(`\nDone:\n  ${tarball}\n  ${tarball}.sha256  (${digest})\n  ${notesPath}`);
  console.log(`Verify with:  (cd ${outDir} && sha256sum -c ${tarballName}.sha256)`);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
