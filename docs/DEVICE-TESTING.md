# Device & OS testing

AllBot runs in three shapes — **web/PWA** (browser on your own server),
**desktop** (Electron shell, `desktop/`), and **Android** (`android/`,
separate). This page is the test matrix for all of them: what must be
checked where, how to run the automated smoke test, and — honestly —
what has actually been verified so far.

## Automated smoke test (every OS)

Zero dependencies, boots the real server on `127.0.0.1` with a throwaway
data dir, probes health/UI/API, reports provider CLIs on `PATH`, exits
`0`/`1`. Your real `data/` and config are never touched.

| OS | Command |
|---|---|
| Linux / macOS | `sh scripts/smoke/smoke.sh` |
| Windows (PowerShell) | `powershell -ExecutionPolicy Bypass -File scripts\smoke\smoke.ps1` |
| Any (Node ≥ 20) | `node scripts/smoke/smoke.mjs [--json] [--engines] [--keep]` |

Plus the unit suite anywhere: `npm test`.

## Matrix

Legend: ✅ verified · 🧪 scaffold/CI-built only · ⬜ not yet tested ·
— not applicable. "Verified" means a human or the smoke script actually
ran it on that OS — CI building an artifact is **not** a device test.

### Server + web UI (`npm start`, browser/PWA)

| OS / device | Server smoke | Browser UI | PWA install | Notes |
|---|---|---|---|---|
| Linux x64 (Ubuntu 24.04) | ✅ 2026-12-21 | ⬜ | ⬜ | Smoke: 24/24, Node v24.22.1 (see log below) |
| Linux arm64 (Raspberry Pi / ARM VPS) | ⬜ | ⬜ | — | Zero deps, should work; unproven |
| Windows 10/11 x64 | ⬜ | ⬜ | ⬜ | Run `smoke.ps1`; watch path separators + CLI `.cmd` shims |
| macOS Apple Silicon (arm64) | ⬜ | ⬜ | ⬜ | Run `smoke.sh` |
| macOS Intel (x64) | ⬜ | ⬜ | ⬜ | |
| Android phone (Chrome, server elsewhere) | — | ⬜ | ⬜ | Needs HTTPS/localhost for install prompt |
| iPhone/iPad (Safari, server elsewhere) | — | ⬜ | ⬜ | Add to Home Screen; manifest partly ignored by iOS |
| VPS (systemd, `deploy/`) | ⬜ | — | — | Behind HTTPS + `ALLBOT_TOKEN` only, never without a token |

### Desktop app (Electron, `desktop/`)

| OS | Installer target | CI build | Installed + launched | Notes |
|---|---|---|---|---|
| Windows 10/11 x64 | NSIS `.exe` (+ portable) | 🧪 `desktop.yml` | ⬜ | Unsigned → SmartScreen warning expected |
| macOS arm64 + x64 | `.dmg` (+ zip) | 🧪 `desktop.yml` | ⬜ | Unsigned/unnotarized → Gatekeeper warning expected |
| Linux x64 | `.AppImage` + `.deb` | ✅ built locally 2026-12-21 + 🧪 `desktop.yml` | ⬜ GUI not launched (no display in VM); bundled server verified via Electron-as-Node | AppImage needs FUSE or `--appimage-extract-and-run` |

CI artifacts are **builds, not releases**: `desktop.yml` uploads them as
workflow artifacts only (no GitHub Release, `publish: none`). First
install on each OS is the real test — record it in the log below.

### Android app (`android/`)

Tracked separately from desktop; see `android/`. APK install/launch on
a real phone: ⬜ record device + Android version here when done.

### Browsers (web UI against a running server)

| Browser | Desktop | Mobile | Notes |
|---|---|---|---|
| Chrome / Edge (Chromium) | ⬜ | ⬜ | PWA install, voice input (Web Speech) |
| Firefox | ⬜ | ⬜ | No PWA install prompt on desktop; voice may be absent |
| Safari | ⬜ | ⬜ | iOS: Add to Home Screen; check Web Push limits |

### Node.js versions (server + smoke)

| Node | Status |
|---|---|
| 20 LTS (minimum, CI) | 🧪 CI runs `npm test` on 20 |
| 22 LTS | ⬜ |
| 24 | ✅ smoke 2026-12-21 (v24.22.1) |

### Provider CLIs (per machine that runs the server)

A bot only answers if its engine CLI is installed **and signed in** on
the server machine. `npm run check-engines` reports both; the smoke
test only reports presence on `PATH`. Test at least one subscription
CLI end-to-end (real reply in chat) per OS before calling that OS done.

## Manual checklist (per device, ~10 minutes)

Run after the smoke test passes. Tick in the log below, note failures
verbatim — "mostly works" is not a result.

- [ ] Server starts, UI loads, no console errors on first paint
- [ ] Chief + Research in the roster; chat opens on Chief
- [ ] Send a message to a bot whose CLI is signed in → real reply streams
- [ ] `@Research …` delegation from Chief returns a combined answer
- [ ] Light/dark theme toggle; layout at phone width (≈390 px) and desktop
- [ ] Attach a file/image; download a bot file
- [ ] Memory add → new chat reflects it; schedule create → fires + notifies
- [ ] History search finds an old message
- [ ] PWA/desktop: install, relaunch from icon, data still there
- [ ] Restart server/app → history, memory, schedules survive
- [ ] Token mode (if used): wrong or missing `ALLBOT_TOKEN` is rejected
- [ ] Desktop only: quit kills the server child (no orphan on the port);
      second launch focuses the existing window

## Result log

Append a row per real run. Keep failures — they are the useful part.

| Date | Tester | Device / OS | Shape | What ran | Result |
|---|---|---|---|---|---|
| 2026-12-21 | Muse (VM) | Ubuntu 24.04.5 LTS x64, kernel 7.0.0-58, Node v24.22.1 | Server smoke | `sh scripts/smoke/smoke.sh` | ✅ 24/24 checks in 0.5 s; health/UI/API/PWA manifest/404 OK; 1 engine CLI on PATH (Muse), sign-in not checked; no browser, desktop, or phone test |
| 2026-12-21 | Muse (VM) | same VM | Desktop build (Linux) | `cd desktop && npm install && npm run dist:linux` | ✅ exit 0 in ~4.5 min (electron-builder 25.1.8, Electron 33.4.11): `AllBot-0.2.0-x86_64.AppImage` (104 MB) + `allbot_0.2.0_amd64.deb` (72 MB, unsigned). Bundled server in `linux-unpacked/resources/allbot-app/` booted via `ELECTRON_RUN_AS_NODE=1`: `/api/health` ok, UI 200, `/api/bots` chief+research. GUI window NOT launched (headless VM); Windows/macOS installers not built locally — CI only |

## Reporting a result

Open a PR or issue with: date, device + OS version, shape
(web/PWA/desktop/Android), Node version, smoke output (or `--json`),
which checklist items passed/failed, and the exact error text for
failures. Update the matrix cells in the same PR.
