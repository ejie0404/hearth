#!/usr/bin/env bash
set -euo pipefail

APP_DIR="/var/www/hearthcroft"
cd "$APP_DIR"

mkdir -p "$APP_DIR/data"

git pull --ff-only origin main
npm ci
npm run build

pm2 startOrReload deploy/servitro/ecosystem.config.cjs --update-env
pm2 save
