# AllBot Desktop

AllBot Desktop is an [Electron](https://www.electronjs.org/) shell in
[`desktop/`](../desktop/) that wraps the **local** AllBot server for
Windows, macOS and Linux. It exists so you can double-click an icon
instead of keeping `npm start` and a browser tab alive. It changes
nothing about how AllBot works underneath:

- The same `src/server.mjs` runs, bound to `127.0.0.1` (random free
  port instead of 8787).
- Bots still run through each provider's **official CLI**, signed in
  with your own accounts, on your own machine.
- History, memory, schedules and files are the same plain files as the
  web version. No AllBot cloud, no telemetry.
- The Android app (`android/`) is separate and untouched by this.

## Honest status

- **Scaffold, not a shipped release.** No official installers, no code
  signing, no notarization, no auto-update yet. You build it yourself.
- **Not yet smoke-tested by the project on any OS.** The first build on
  each platform is the real test — please report what breaks.
- Unsigned builds trigger OS warnings: SmartScreen on Windows
  ("More info → Run anyway"), Gatekeeper on macOS (right-click → Open,
  or `xattr -dr com.apple.quarantine /Applications/AllBot.app`).
- Electron apps are big: expect a ~150–250 MB installed footprint,
  mostly Chromium + Node. That is the price of the wrapper; the plain
  `npm start` + PWA route stays featherweight.

## Toolchain

| Need | Notes |
|---|---|
| Node.js ≥ 20 + npm | Build machine only; end users don't need Node |
| Electron `^33` + electron-builder `^25` | devDependencies of `desktop/` only — root stays zero-dependency |
| Disk | ~1 GB for `desktop/node_modules/` + `desktop/dist/`; Electron alone downloads ~100 MB+ |
| Windows target | Build on Windows. (Linux + Wine can work; it's fiddly and untested here.) |
| macOS target | **Build on a Mac.** Signing/notarization additionally needs a paid Apple Developer account — not configured. |
| Linux target | AppImage runs anywhere; deb needs `fakeroot`/`dpkg` tooling on the build machine |

## Run it in dev

```sh
cd desktop
npm install   # one-time, downloads Electron
npm start
```

Dev mode runs the server from the repo root, so it shares config and
history with a plain `npm start` at the repo root (don't run both at
once on the same data — pick one).

## Build installers

```sh
cd desktop
npm install
npm run pack        # unpacked app in dist/ — fastest smoke test
npm run dist:win    # NSIS installer + portable .exe   (on Windows)
npm run dist:mac    # .dmg + .zip                      (on macOS)
npm run dist:linux  # .AppImage + .deb                 (on Linux)
```

Targets and app identity (`studio.lembarkreatif.allbot`, product name
AllBot, icon from `public/icons/icon-512.png`) are configured in
`desktop/package.json` under `build`. Keep `desktop/package.json`'s
version in sync with the root `package.json` when releasing.

## How it works

1. `desktop/main.cjs` picks a free port, then spawns the server with
   Electron's bundled Node (`ELECTRON_RUN_AS_NODE=1`, so end users
   need no Node install), `HOST=127.0.0.1`, `PORT=<free port>`.
2. It polls `/api/health`, then opens a `BrowserWindow` on
   `http://127.0.0.1:<port>`.
3. Quitting the app kills the server child. A single-instance lock
   focuses the existing window instead of starting a second server.

### Where data lives (packaged app)

The install directory/asar is read-only, so the bundled server tree
(`src/`, `public/`, example config — shipped via electron-builder
`extraResources` as `allbot-app/`) is copied on every launch to:

| OS | Path |
|---|---|
| Windows | `%APPDATA%\AllBot\allbot-app\` |
| macOS | `~/Library/Application Support/AllBot/allbot-app/` |
| Linux | `~/.config/AllBot/allbot-app/` |

Code and UI files refresh on upgrade; your real
`config/allbot.config.json` and everything under `data/` are
preserved. Back up by copying that folder. To uninstall cleanly,
delete the app **and** that folder.

Advanced overrides: `ALLBOT_ROOT=/path/to/allbot` runs a fixed server
tree instead of the copied one; `ALLBOT_PORT=8787` pins the port
(useful if you also open the UI in a browser or phone on the same
machine — remember it still binds `127.0.0.1` only).

## Security model

- Renderer lockdown: `contextIsolation: true`,
  `nodeIntegration: false`, `sandbox: true`, **no preload script**.
  The page is the plain AllBot web UI with no Node/Electron access.
- Navigation is locked to the local server origin. Other `https://`
  links open in your system browser.
- Clerk sign-in popups (`*.clerk.accounts.dev`, `*.clerk.com`) open as
  child windows with the same lockdown, so Google/email OAuth can
  complete inside the app. **Limit:** a Clerk instance on a custom
  domain isn't in that allowlist — its popup is pushed to the system
  browser and may not return. Workaround for now: add your domain to
  `isClerkUrl()` in `desktop/main.cjs`, or use local/demo mode on
  desktop and Clerk on web/phone.
- Local/demo mode warning still applies: without Clerk, anyone who can
  reach the port can use your bots. On desktop that's only local
  processes/users (loopback bind), same exposure as `npm start`.
- Provider credentials never enter the app; they stay inside each
  provider's official CLI, exactly as on the web.

## Known gaps / roadmap for desktop

- [ ] First real build + smoke test on Windows, macOS, Linux
- [ ] Code signing (Windows) and signing + notarization (macOS)
- [ ] Auto-update (electron-updater) once signed releases exist
- [ ] Custom-domain Clerk popup allowlist via config instead of code
- [ ] System tray / run-in-background so schedules fire with the
      window closed (today: closing the window quits on Windows/Linux;
      on macOS the server keeps running until you quit the app)
- [ ] Smaller footprint evaluation (e.g. Tauri) if Electron's size
      becomes a real complaint
