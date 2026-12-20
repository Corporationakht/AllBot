#!/usr/bin/env bash
# Build the bundled local-terminal rootfs asset for the AllBot APK:
#   app/src/main/assets/rootfs.tar.gz        (Alpine aarch64 + Node + CLIs)
#   app/src/main/assets/rootfs-manifest.txt  (versions + SHA-256)
#
# The APK is "siap pakai": after install, the app extracts this asset
# locally (no setup download) and the user goes straight to the official
# provider login. Only components whose license allows redistribution are
# bundled:
#   - Alpine Linux minirootfs + apk packages (per-package licenses, mostly
#     MIT/GPL/Apache; list generated into the rootfs, see BUNDLED.md)
#   - Node.js / npm (MIT / Artistic-2.0) via Alpine packages
#   - Muse        @openai/codex       Apache-2.0
#   - Gemini CLI       @google/gemini-cli  Apache-2.0
#   - GitHub Copilot   @github/copilot     proprietary, but its license
#     expressly allows redistributing UNMODIFIED copies bundled inside a
#     larger application that adds material functionality, with the license
#     copy retained (it is, inside the package). AllBot is that larger app;
#     the CLI is never distributed standalone or modified.
# NOT bundled (no redistribution grant): Claude Code (Anthropic, all rights
# reserved), Antigravity agy (Google), Grok Build (xAI), Muse (Meta).
# Those stay one-tap official downloads inside the app. See
# android/licenses/NOTICE.md and docs/TERMINAL-LOKAL.md.
#
# Host needs: bash, curl, tar, gzip, python3, npm (Node >= 20), network.
# Downloads happen HERE, at build time, from the official sources
# (dl-cdn.alpinelinux.org, registry.npmjs.org) — never on the user's phone.
set -euo pipefail
cd "$(dirname "$0")"

ALPINE_VER="${ALPINE_VER:-3.24.4}"
ALPINE_BRANCH="v${ALPINE_VER%.*}"
# SHA-256 published next to the archive on dl-cdn.alpinelinux.org.
ALPINE_SHA256="${ALPINE_SHA256:-4b14c18f7e90a063b61462ea1462a5732c154bf6adad594974fe6487cd98a8de}"
CODEX_VER="${CODEX_VER:-0.179.0}"        # @openai/codex, Apache-2.0
GEMINI_VER="${GEMINI_VER:-0.74.1}"       # @google/gemini-cli, Apache-2.0
COPILOT_VER="${COPILOT_VER:-1.0.129}"    # @github/copilot, see license note above
ROOTFS_VERSION="${ROOTFS_VERSION:-1.0.0-rootfs1}"
APK_PACKAGES="nodejs npm git bash curl ca-certificates openssh-client ripgrep bubblewrap libssl3 libcrypto3 libgcc"

WORK="${ALLBOT_ROOTFS_WORK:-$PWD/build/rootfs-work}"
ASSETS="$PWD/app/src/main/assets"
ROOTFS="$WORK/rootfs"
case "$WORK" in */rootfs-work) ;; *) echo "Refusing unsafe WORK=$WORK" >&2; exit 1;; esac
rm -rf "$WORK"
mkdir -p "$ROOTFS" "$ASSETS" "$WORK/npm-cache"

echo "== Alpine $ALPINE_VER minirootfs aarch64"
curl -fsSL -o "$WORK/alpine.tar.gz" \
  "https://dl-cdn.alpinelinux.org/alpine/$ALPINE_BRANCH/releases/aarch64/alpine-minirootfs-$ALPINE_VER-aarch64.tar.gz"
echo "$ALPINE_SHA256  $WORK/alpine.tar.gz" | sha256sum -c -
tar --no-same-owner -xzf "$WORK/alpine.tar.gz" -C "$ROOTFS"
printf 'nameserver 1.1.1.1\nnameserver 8.8.8.8\n' > "$ROOTFS/etc/resolv.conf"
mkdir -p "$ROOTFS/root" "$ROOTFS/tmp"

echo "== apk-tools-static (host) to install aarch64 packages offline-scripts"
HOST_ARCH="$(uname -m)"
curl -fsSL -o "$WORK/APKINDEX.tar.gz" \
  "https://dl-cdn.alpinelinux.org/alpine/$ALPINE_BRANCH/main/$HOST_ARCH/APKINDEX.tar.gz"
APK_STATIC_VER="$(python3 - "$WORK/APKINDEX.tar.gz" <<'PY'
import sys, tarfile
with tarfile.open(sys.argv[1], "r:gz") as t:
    idx = t.extractfile("APKINDEX").read().decode()
for block in idx.split("\n\n"):
    fields = dict(l.split(":", 1) for l in block.splitlines() if ":" in l)
    if fields.get("P") == "apk-tools-static":
        print(fields["V"]); break
PY
)"
echo "apk-tools-static $APK_STATIC_VER ($HOST_ARCH)"
curl -fsSL -o "$WORK/apk-static.apk" \
  "https://dl-cdn.alpinelinux.org/alpine/$ALPINE_BRANCH/main/$HOST_ARCH/apk-tools-static-$APK_STATIC_VER.apk"
mkdir -p "$WORK/apkstatic"
tar --no-same-owner -xzf "$WORK/apk-static.apk" -C "$WORK/apkstatic" sbin/apk.static 2>/dev/null \
  || tar --no-same-owner -xzf "$WORK/apk-static.apk" -C "$WORK/apkstatic"
APK="$WORK/apkstatic/sbin/apk.static"
chmod +x "$APK"

echo "== apk add (aarch64, signatures verified by apk, no install scripts)"
# shellcheck disable=SC2086
"$APK" --root "$ROOTFS" --arch aarch64 --no-scripts --no-cache add $APK_PACKAGES

echo "== Bundled CLIs via npm (arm64/musl platform packages, unmodified)"
export npm_config_cache="$WORK/npm-cache"
npm install -g --prefix "$ROOTFS/usr/local" --ignore-scripts --no-audit --no-fund \
  --os=linux --cpu=arm64 --libc=musl \
  "@openai/codex@$CODEX_VER" "@github/copilot@$COPILOT_VER"
# Gemini CLI: omit optionals so npm does not pull wrong-arch native
# prebuilds; its bundled JS + arm64/musl keytar prebuild still ship.
npm install -g --prefix "$ROOTFS/usr/local" --ignore-scripts --no-audit --no-fund \
  --os=linux --cpu=arm64 --libc=musl --omit=optional \
  "@google/gemini-cli@$GEMINI_VER"

echo "== Verify bundled payload"
for f in usr/bin/node usr/bin/npm bin/bash usr/bin/git usr/bin/curl \
         usr/local/bin/codex usr/local/bin/copilot usr/local/bin/gemini \
         usr/local/lib/node_modules/@openai/codex/node_modules/@openai/codex-linux-arm64 \
         usr/local/lib/node_modules/@github/copilot/node_modules/@github/copilot-linuxmusl-arm64 \
         usr/local/lib/node_modules/@github/copilot/LICENSE.md \
         etc/ssl/certs/ca-certificates.crt; do
  [ -e "$ROOTFS/$f" ] || { echo "MISSING in rootfs: $f" >&2; exit 1; }
done
python3 - "$ROOTFS" <<'PY'
import os, struct, sys
root = sys.argv[1]
def is_aarch64_elf(path):
    with open(path, "rb") as fh:
        head = fh.read(20)
    return head[:4] == b"\x7fELF" and struct.unpack("<H", head[18:20])[0] == 183
for rel in ["usr/bin/node", "bin/bash", "usr/bin/git"]:
    assert is_aarch64_elf(os.path.join(root, rel)), f"{rel} is not aarch64 ELF"
# Largest file in each native CLI package must be an aarch64 ELF too.
for pkg in ["usr/local/lib/node_modules/@openai/codex/node_modules/@openai/codex-linux-arm64",
            "usr/local/lib/node_modules/@github/copilot/node_modules/@github/copilot-linuxmusl-arm64"]:
    biggest, size = None, -1
    for dp, _dn, fn in os.walk(os.path.join(root, pkg)):
        for name in fn:
            p = os.path.join(dp, name)
            if not os.path.islink(p) and os.path.getsize(p) > size:
                biggest, size = p, os.path.getsize(p)
    assert biggest and is_aarch64_elf(biggest), f"{pkg}: largest file not aarch64 ELF: {biggest}"
    print(f"aarch64 OK: {os.path.relpath(biggest, root)} ({size//1024//1024} MiB)")
print("payload verification OK")
PY

echo "== License manifest inside rootfs"
mkdir -p "$ROOTFS/usr/share/allbot/licenses"
# Apache-2.0 requires a copy of the license with redistribution; the Codex
# platform package ships none, so keep the full text here (same text as
# Gemini CLI's LICENSE). Copilot's license copy is retained as required.
cp "$ROOTFS/usr/local/lib/node_modules/@google/gemini-cli/LICENSE" \
   "$ROOTFS/usr/share/allbot/licenses/Apache-2.0.txt"
cp "$ROOTFS/usr/local/lib/node_modules/@github/copilot/LICENSE.md" \
   "$ROOTFS/usr/share/allbot/licenses/GitHub-Copilot-CLI-License.md"
python3 - "$ROOTFS" "$ALPINE_VER" "$CODEX_VER" "$GEMINI_VER" "$COPILOT_VER" "$ROOTFS_VERSION" <<'PY'
import sys
root, alpine, codex, gemini, copilot, version = sys.argv[1:7]
pkgs, cur = [], {}
for line in open(f"{root}/lib/apk/db/installed", encoding="utf-8", errors="replace"):
    line = line.rstrip("\n")
    if not line:
        if cur.get("P"): pkgs.append(cur)
        cur = {}
    elif ":" in line and len(line.split(":", 1)[0]) == 1:
        cur[line[0]] = line[2:]
if cur.get("P"): pkgs.append(cur)
lines = [
    "# Bundled in the AllBot APK local terminal (rootfs)",
    "",
    f"Rootfs version: {version}",
    f"Alpine Linux minirootfs {alpine} (aarch64) + apk packages below,",
    "unmodified from dl-cdn.alpinelinux.org; each package keeps its own",
    "license (SPDX id shown). Corresponding source: Alpine aports /",
    "upstream projects. Node.js and npm come from these Alpine packages",
    "(Node.js: MIT; npm: Artistic-2.0).",
    "",
    "Bundled provider CLIs (unmodified, from registry.npmjs.org):",
    f"- Muse @openai/codex {codex} — Apache-2.0",
    f"- Gemini CLI @google/gemini-cli {gemini} — Apache-2.0",
    f"- GitHub Copilot CLI @github/copilot {copilot} — GitHub Copilot CLI",
    "  License: redistribution of unmodified copies bundled inside a larger",
    "  application is expressly permitted with the license copy retained",
    "  (see usr/local/lib/node_modules/@github/copilot/LICENSE.md).",
    "  Not open source; never distributed standalone or modified.",
    "",
    "Not bundled (no redistribution grant): Claude Code, Antigravity agy,",
    "Grok Build, Muse. The app downloads those from their official",
    "sources only when the user taps connect.",
    "",
    "## Alpine packages",
    "",
]
for p in sorted(pkgs, key=lambda p: p["P"]):
    lines.append(f"- {p['P']} {p.get('V','')} — {p.get('L','(see upstream)')}")
open(f"{root}/usr/share/allbot/BUNDLED.md", "w").write("\n".join(lines) + "\n")
print(f"{len(pkgs)} Alpine packages listed")
PY

echo "== Pack asset"
rm -rf "$ROOTFS/var/cache/apk"/* "$ROOTFS/tmp"/* "$ROOTFS/root/.npm" 2>/dev/null || true
du -sh "$ROOTFS"
tar --sort=name --owner=0 --group=0 --numeric-owner \
  -I 'gzip -n -9' -cf "$ASSETS/rootfs.tar.gz" -C "$ROOTFS" .
SHA="$(sha256sum "$ASSETS/rootfs.tar.gz" | cut -d' ' -f1)"
BYTES="$(stat -c%s "$ASSETS/rootfs.tar.gz")"
cat > "$ASSETS/rootfs-manifest.txt" <<EOF
version=$ROOTFS_VERSION
sha256=$SHA
bytes=$BYTES
alpine=$ALPINE_VER
codex=$CODEX_VER
gemini=$GEMINI_VER
copilot=$COPILOT_VER
EOF
ls -lh "$ASSETS/rootfs.tar.gz" "$ASSETS/rootfs-manifest.txt"
echo "Bundled rootfs asset ready: $ROOTFS_VERSION, $BYTES bytes, sha256 $SHA"
