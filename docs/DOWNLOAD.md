# Download & install AllBot

**Honest status first:** AllBot is beta and local-first. There is no
AllBot cloud and — yet — no official signed installer downloads. Every
option below runs the server **on your own device** with **your own**
provider accounts. Pick the row that fits:

| Option | Best for | You need |
|---|---|---|
| [Source tarball](#1-source-tarball) | Laptop / home server / your VPS | Node.js ≥ 20 |
| [Git clone](#2-git-clone) | Following development, contributing | Node.js ≥ 20, git |
| [Install as an app (PWA)](#3-install-as-an-app-pwa) | Phone home screen, laptop dock | A running AllBot server + browser |
| [Desktop app (Electron)](#4-desktop-app-electron-build-it-yourself) | Windows/Mac/Linux window, no terminal | Build toolchain (see [DESKTOP.md](DESKTOP.md)) |
| Android | Phone | See `android/` in the repo — separate from desktop |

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
sha256sum -c allbot-0.1.0.tar.gz.sha256        # Linux
shasum -a 256 -c allbot-0.1.0.tar.gz.sha256    # macOS
# Windows PowerShell:  Get-FileHash allbot-0.1.0.tar.gz -Algorithm SHA256
#                      (compare with the hash inside the .sha256 file)

# 2. Unpack and run — no npm install, AllBot has zero dependencies
tar -xzf allbot-0.1.0.tar.gz
cd allbot-0.1.0
npm start            # http://127.0.0.1:8787
```

Notes:

- The tarball never contains `.env*` secrets, a real
  `config/allbot.config.json`, or anything under `data/` — your config
  and history are created locally on first use.
- The server binds `127.0.0.1` by default. Before exposing it to your
  phone or the internet, enable Clerk + the email allowlist and put it
  behind HTTPS — see [AUTH-CLERK.md](AUTH-CLERK.md). Never expose
  local/demo mode.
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

## 4. Desktop app (Electron, build it yourself)

`desktop/` contains an Electron shell for Windows, macOS and Linux
that starts the local server for you and opens it in a window — end
users don't need Node.js, but **builders** do, plus a ~100 MB+
Electron download. There are no prebuilt/signed installers yet, and
macOS builds must be made on a Mac. Full instructions, data
locations and security notes: [DESKTOP.md](DESKTOP.md).

## Which version do I have?

The version lives in the root `package.json` (`0.1.0` at the time of
writing) and in [CHANGELOG.md](../CHANGELOG.md). The desktop scaffold
mirrors it in `desktop/package.json` — bump both together when cutting
a release.
