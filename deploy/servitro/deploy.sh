#!/usr/bin/env bash
set -euo pipefail

APP_DIR="/var/www/hearthcroft"
cd "$APP_DIR"

mkdir -p "$APP_DIR/data"

if [ -d "$APP_DIR/Packages" ] && [ ! -e "$APP_DIR/packages" ]; then
  ln -s Packages "$APP_DIR/packages"
fi

git pull --ff-only origin main
npm ci
npm run build

systemctl restart hearthcroft-api
systemctl is-active --quiet hearthcroft-api
echo "Hearthcroft deployed and hearthcroft-api is active."
