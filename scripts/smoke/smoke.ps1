# AllBot smoke test — Windows PowerShell wrapper.
# Usage: powershell -ExecutionPolicy Bypass -File scripts\smoke\smoke.ps1 [--json] [--engines] [--keep]
$ErrorActionPreference = "Stop"
Set-Location (Join-Path $PSScriptRoot "..\..")
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host "FAIL: node not found on PATH - install Node.js >= 20 (https://nodejs.org)"
    exit 1
}
& node scripts\smoke\smoke.mjs @args
exit $LASTEXITCODE
