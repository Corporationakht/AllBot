# Smoke tests

One zero-dependency smoke test for every OS. It boots the real AllBot
server on `127.0.0.1` (random free port, throwaway data dir, local/demo
mode), probes the health/UI/API endpoints, reports which provider CLIs
are on `PATH`, then shuts everything down. Your real `data/` and config
are never touched.

| OS | Command |
|---|---|
| Linux / macOS | `sh scripts/smoke/smoke.sh` |
| Windows (PowerShell) | `powershell -ExecutionPolicy Bypass -File scripts\smoke\smoke.ps1` |
| Any (Node ≥ 20) | `node scripts/smoke/smoke.mjs` |

Options: `--json` (machine-readable), `--engines` (also run each found
CLI's `--version`), `--keep` (keep the temp data dir for debugging).
Exit code `0` = all checks passed, `1` = something failed.

A missing provider CLI is **not** a failure — the server is fine without
one; bots just can't answer until you install + sign in to a CLI
(`npm run check-engines` shows sign-in state).

Full device/OS coverage plan and manual checklists:
[`docs/DEVICE-TESTING.md`](../../docs/DEVICE-TESTING.md).
