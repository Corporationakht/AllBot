# Bundled components in the AllBot APK

The APK is **siap pakai** (ready to use): the local terminal ships inside
the APK, so after install there is no setup download — the app extracts
the bundled rootfs locally and the user goes straight to the official
provider login (Google / email / device code). Only components whose
license allows redistribution are bundled. Build the rootfs asset with
`android/make-rootfs.sh` (downloads happen at build time from the
official sources, never on the user's phone).

## Native libraries (arm64-v8a)

AllBot bundles PRoot so the local terminal can run on modern Android
(binaries may only execute from the app's native library directory).
These are unmodified Termux package binaries, except the ELF `DT_NEEDED`
string `libtalloc.so.2` shortened to `libtalloc.so` so Android's native
library loader accepts the file name.

| File | Upstream | Version | License |
|---|---|---|---|
| libproot.so, libproot_loader.so | PRoot (Termux fork), https://github.com/termux/proot | 5.1.107.105 | GPL-2.0-or-later |
| libtalloc.so | talloc (Samba), via Termux | 2.6.0 | LGPL-3.0-or-later |
| libandroid-shmem.so | libandroid-shmem, via Termux | 0.7 | BSD-style (see upstream) |

Package sources: https://packages.termux.dev/apt/termux-main
(proot_5.1.107.105_aarch64.deb, libtalloc_2.6.0_aarch64.deb,
libandroid-shmem_0.7_aarch64.deb). Corresponding source is available from
the upstream projects above.

## Bundled rootfs asset (`assets/rootfs.tar.gz`, generated, git-ignored)

| Component | Version (0.6.0) | License | Redistribution |
|---|---|---|---|
| Alpine Linux minirootfs aarch64 + apk packages (incl. Node.js, npm, git, bash, curl, ripgrep, bubblewrap, OpenSSH client) | Alpine 3.24.4; Node 24.x | Per package (MIT, GPL-2.0, Apache-2.0, …; Node.js MIT, npm Artistic-2.0) | Allowed; full package list with SPDX ids is generated into the rootfs at `usr/share/allbot/BUNDLED.md`, source via Alpine aports/upstream |
| Muse (`@openai/codex`, linux-arm64/musl) | 0.179.0 | Apache-2.0 | Allowed; license text in rootfs `usr/share/allbot/licenses/Apache-2.0.txt` |
| Gemini CLI (`@google/gemini-cli`) | 0.74.1 | Apache-2.0 | Allowed; LICENSE retained in the package + copy above |
| GitHub Copilot CLI (`@github/copilot`, linuxmusl-arm64) | 1.0.129 | GitHub Copilot CLI License (proprietary) | **Expressly allowed only** as unmodified copies bundled inside a larger application/service that provides material functionality beyond the CLI, not standalone/primary, with the license copy and notices retained, host app licensed independently. AllBot (multi-bot chat UI, local terminal, other providers) is that larger app; the CLI is unmodified and its `LICENSE.md` is retained in the package and copied to `usr/share/allbot/licenses/` |

## NOT bundled — no redistribution grant

These stay one-tap downloads from the provider's official source inside
the app (the nearest lawful path), then official login:

| CLI | Why not bundled | In-app path |
|---|---|---|
| Claude Code (Anthropic) | Proprietary, "all rights reserved", use under Anthropic terms; no redistribution grant | Tap connect → official npm install in the local rootfs → official Claude login |
| Antigravity `agy` (Google) | Proprietary; Google's license does not allow bundling the binary | Tap connect → official installer → Google login |
| Grok Build (xAI) | Proprietary; also needs glibc (Alpine is musl) | Tap connect → official installer (may fail on Alpine) |
| Muse (Meta) | Proprietary; sandbox may fail on Alpine | Tap connect → official installer (experimental) |

Trademarks belong to their owners; provider names are used only to
identify the CLIs the user signs in to with their own accounts.
