# AllBot Desktop (Electron scaffold)

A thin, locked-down Electron shell around the **local** AllBot server
(`../src/server.mjs`). It does not change how AllBot works: the server
still binds to `127.0.0.1` (on a random free port), provider CLIs still
run locally with your own accounts, and all data stays on your machine.
The desktop app just removes the "keep a terminal + browser tab open"
step. Full guide: [`../docs/DESKTOP.md`](../docs/DESKTOP.md).

## Honest status

- This is a **scaffold**, not a shipped, signed release. There are no
  official installers yet — you build it yourself (below).
- It has **not** been built or smoke-tested on Windows/macOS/Linux by
  the project yet. First build on each OS is the real test.
- No code signing, no notarization, no auto-update. Unsigned builds
  will trigger SmartScreen (Windows) / Gatekeeper (macOS) warnings.
- The Android APK is a separate thing and is not touched by this folder.

## Toolchain you need (and what it costs)

| Need | Notes |
|---|---|
| Node.js ≥ 20 + npm | Same as AllBot itself |
| Electron (`^33`, devDependency) | ~100 MB+ download on `npm install`, per platform |
| electron-builder (`^25`, devDependency) | Pulls its own tooling (NSIS, etc.) on first build |
| Disk | Budget ~1 GB for `node_modules/` + `dist/` per platform |
| Windows build | Build on Windows (or Wine on Linux — fiddly) |
| macOS build | **Must build on a Mac**; signing/notarization needs a paid Apple Developer account |
| Linux build | AppImage + deb; deb needs `fakeroot`/`dpkg` tooling on the build machine |

Nothing here is a runtime dependency of AllBot: the root `package.json`
stays zero-dependency. Electron lives only in this folder.

## Run in dev (from the repo)

```sh
cd desktop
npm install   # downloads Electron — big, one time
npm start     # opens the window; server runs from the repo root
```

Dev mode uses the repo root as the server root, so config/history are
the same files `npm start` at the repo root would use.

## Build installers

```sh
cd desktop
npm install
npm run dist:win    # NSIS installer + portable .exe  (on Windows)
npm run dist:mac    # .dmg + .zip                     (on macOS)
npm run dist:linux  # .AppImage + .deb                (on Linux)
npm run pack        # unpacked app dir only, fastest smoke test
```

Output lands in `desktop/dist/` (git-ignored).

## How the packaged app stores data

The install directory (and asar) is read-only, so on launch the bundled
server tree (`src/`, `public/`, example config) is copied to
`<userData>/allbot-app/` and run from there with Electron's bundled
Node (`ELECTRON_RUN_AS_NODE=1`) — end users do **not** need Node.js
installed. Your real `config/allbot.config.json` and everything under
`data/` are preserved across upgrades; only code/UI files refresh.

- Windows: `%APPDATA%\AllBot\allbot-app\`
- macOS: `~/Library/Application Support/AllBot/allbot-app/`
- Linux: `~/.config/AllBot/allbot-app/`

Overrides (advanced): `ALLBOT_ROOT=/path/to/allbot` runs a server tree
from a fixed folder instead; `ALLBOT_PORT=8787` pins the port.

## Security notes

- `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`,
  and **no preload script** — the page is the plain AllBot web UI with
  zero Node/Electron surface.
- In-window navigation is locked to the local server origin; other
  `https://` links open in your system browser. Clerk sign-in popups
  (`*.clerk.accounts.dev`, `*.clerk.com`) are allowed as child windows
  with the same lockdown. If your Clerk instance uses a custom domain,
  OAuth popups will be pushed to the system browser and may not return
  to the app — use local/demo mode or add your domain in `main.cjs`
  (`isClerkUrl`) for now.
- The server still warns when Clerk is not configured (local/demo
  mode). On desktop it only listens on `127.0.0.1`, but any local
  process/user on the machine can reach it, same as `npm start`.
