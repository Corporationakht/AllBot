#!/bin/sh
# AllBot smoke test — Linux / macOS wrapper.
# Usage: sh scripts/smoke/smoke.sh [--json] [--engines] [--keep]
set -eu
cd "$(dirname "$0")/../.."
if ! command -v node >/dev/null 2>&1; then
  echo "FAIL: node not found on PATH — install Node.js >= 20 (https://nodejs.org)" >&2
  exit 1
fi
exec node scripts/smoke/smoke.mjs "$@"
