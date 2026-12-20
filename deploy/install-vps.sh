#!/usr/bin/env bash
# Install AllBot on an Ubuntu VPS as a systemd service.
# Review before running. Does NOT install or sign in any AI CLI for you:
# sign in per engine afterwards as the `allbot` user (see docs/ENGINES.md).
set -euo pipefail
if [ "$(id -u)" -ne 0 ]; then echo "Run as root (sudo)."; exit 1; fi
command -v node >/dev/null || { echo "Install Node.js >= 20 first."; exit 1; }
id allbot >/dev/null 2>&1 || useradd --system --create-home --shell /bin/bash allbot
mkdir -p /opt/allbot
cp -r "$(dirname "$0")/.."/* /opt/allbot/ 2>/dev/null || true
cp -n /opt/allbot/config/allbot.config.example.json /opt/allbot/config/allbot.config.json || true
chown -R allbot:allbot /opt/allbot
cp "$(dirname "$0")/allbot.service" /etc/systemd/system/allbot.service
systemctl daemon-reload
systemctl enable --now allbot
echo "AllBot on http://127.0.0.1:8787 — set CLERK_PUBLISHABLE_KEY + ALLBOT_ALLOWED_EMAILS (docs/AUTH-CLERK.md), then put it behind HTTPS/tunnel."
echo "Next: sudo -u allbot -i, then sign in to each engine CLI you use."
