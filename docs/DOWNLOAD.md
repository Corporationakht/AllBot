# Download & install AllBot

**AllBot v1.0.1:**
https://github.com/Corporationakht/AllBot/releases/tag/v1.0.1 has
Windows (NSIS + portable), the source tarball, and `SHA256SUMS.txt`.
The Android APK, macOS (dmg + zip), and Linux (AppImage + deb) builds
are in the
[v1.0.0 release](https://github.com/Corporationakht/AllBot/releases/tag/v1.0.0). Honest status:
AllBot is local-first, there is no AllBot cloud, Windows/macOS
installers are **unsigned** (SmartScreen/Gatekeeper warnings expected),
and the APK is **debug-signed** for sideloading. The v1.0.0 Windows
installer showed "AllBot failed to start"; use v1.0.1 on Windows. Every option runs on
**your own device** with **your own** provider accounts.

| Option | Best for | You need |
|---|---|---|
| [Source tarball](#1-source-tarball) | Laptop / home server / your VPS | Node.js ≥ 20 |
| [Git clone](#2-git-clone) | Following development, contributing | Node.js ≥ 20, git |
| [Install as an app (PWA)](#3-install-as-an-app-pwa) | Phone home screen, laptop dock | A running AllBot server + browser |
| [Desktop app](#4-desktop-app-electron) | Windows/Mac/Linux window, no terminal | Installer from the v1.0.0 release (unsigned) |
| Android APK | Phone (arm64, Android 8+) | `AllBot-1.0.0-android-arm64.apk` from the v1.0.0 release (debug-signed sideload) |

Whichever you pick, the bots themselves run through each provider's
**official CLI** (Claude Code, Codex, Antigravity, …), so install and
sign in to the CLIs you want on the machine that runs the server.
`npm run check-engines` shows what is installed and signed in.

## 1. Source tarball

Releases are packaged as `allbot-<version>.tar.gz` with a matching
`allbot-<version>.tar.gz.sha256` checksum file (built by
[`scripts/release.mjs`](../scripts/release.mjs)).

```sh
# 1. Verify the download matches the published checksum
sha256sum -c allbot-1.0.0.tar.gz.sha256        # Linux
shasum -a 256 -c allbot-1.0.0.tar.gz.sha256    # macOS
# Windows PowerShell:  Get-FileHash allbot-1.0.0.tar.gz -Algorithm SHA256
#                      (compare with the hash inside the .sha256 file)

# 2. Unpack and run — no npm install, AllBot has zero dependencies
tar -xzf allbot-1.0.0.tar.gz
cd allbot-1.0.0
npm start            # http://127.0.0.1:8787
```

Notes:

- The tarball never contains `.env*` secrets, a real
  `config/allbot.config.json`, or anything under `data/` — your config
  and history are created locally on first use.
- The server binds `127.0.0.1` by default. Before exposing it to your
  phone or the internet, set a long random `ALLBOT_TOKEN` and put it
  behind HTTPS. Never expose it without a token.
- Maintainers: `node scripts/release.mjs --dry-run` previews a
  release; without `--dry-run` it writes the tarball, checksum and
  git-log release notes to `dist-release/` (git-ignored by the script
  itself). Add `--update-changelog` to also insert a section into
  [CHANGELOG.md](../CHANGELOG.md).

## 2. Git clone

```sh
git clone https://github.com/Corporationakht/AllBot.git
cd AllBot
npm start            # Node.js ≥ 20, zero dependencies
npm test             # optional: run the test suite
```

## 3. Install as an app (PWA)

AllBot's web UI ships a web app manifest
([`public/manifest.webmanifest`](../public/manifest.webmanifest),
192/512/maskable icons) and a service worker
([`public/sw.js`](../public/sw.js)) that caches only the app shell —
`/api/` requests always hit the network, so chat and auth are never
served stale. With your AllBot server reachable from the device
(same machine, LAN, or your HTTPS tunnel/VPS):

- **Android (Chrome):** open AllBot → ⋮ menu → *Install app* /
  *Add to Home screen*.
- **iPhone/iPad (Safari):** open AllBot → Share → *Add to Home Screen*.
  (iOS ignores most of the manifest; the apple-touch-icon is included.)
- **Desktop (Chrome/Edge):** open AllBot → install icon in the
  address bar → *Install*.

Honest limits:

- Browsers only offer install over **HTTPS or `localhost`** — a plain
  `http://192.168.x.x` LAN address usually won't qualify. Use a tunnel
  or reverse proxy with HTTPS for phone installs.
- The PWA is a window onto **your server**; if the server is off, the
  shell opens offline but chat needs the server. There is no offline
  chat or push notification to a closed app yet.
- **Wiring still needed:** the service worker only activates once the
  page registers it. Add this snippet to `public/app.js` (or an inline
  script in `public/index.html`) — it is intentionally not bundled
  into those files yet:

  ```js
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }
  ```

  Until then the manifest alone gives you a home-screen shortcut with
  the AllBot icon and standalone window on most platforms, but Chrome
  won't show the full install prompt.

## 4. Desktop app (Electron)

Windows: download from the
[v1.0.1 release](https://github.com/Corporationakht/AllBot/releases/tag/v1.0.1).
macOS and Linux: the
[v1.0.0 release](https://github.com/Corporationakht/AllBot/releases/tag/v1.0.0).
Installers are unsigned: Windows SmartScreen (**More info → Run
anyway**) and macOS Gatekeeper (right-click → **Open**) warnings are
expected until code-signing certificates exist. Verify downloads
against `SHA256SUMS.txt`. Build-it-yourself instructions, data
locations and security notes: [DESKTOP.md](DESKTOP.md).

## 5. Android APK

Download `AllBot-1.0.0-android-arm64.apk` from the v1.0.0 release and
sideload it (arm64, Android 8+; first launch extracts ~877 MB, keep
~1.3 GB free). The APK is debug-signed, not a Play Store build. Codex,
Gemini CLI, and Copilot CLI are bundled; Claude Code, Antigravity,
Grok, and Muse cannot be redistributed under their licenses, so the
app downloads them once from the provider's official source, then you
sign in through the official CLI login.

## Which version do I have?

The version lives in the root `package.json` (`1.0.1`), mirrored in
`desktop/package.json`. The Android `versionName` stays `1.0.0` until a
new APK is built, and in
[CHANGELOG.md](../CHANGELOG.md).
