#!/usr/bin/env bash
set -euo pipefail

# One-Command Zero-Downtime Build & Nginx Theme Deployment Script
# Configure local (git-ignored) `.deploy.env` or export environment variables:
#   DEPLOY_TARGET="user@your-nginx-host"     # omit for local host deployment
#   NGINX_THEME_DIR="/etc/nginx/custom-themes"
#   NGINX_SITE_CONF="/etc/nginx/sites-available/overleaf.conf"

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
if [ -f "$ROOT_DIR/.deploy.env" ]; then
  # shellcheck disable=SC1091
  source "$ROOT_DIR/.deploy.env"
fi

NGINX_THEME_DIR="${NGINX_THEME_DIR:-/etc/nginx/custom-themes}"
NGINX_SITE_CONF="${NGINX_SITE_CONF:-/etc/nginx/sites-available/overleaf.conf}"

node "$ROOT_DIR/scripts/build.mjs"
HASH=$(node -e "console.log(JSON.parse(require('fs').readFileSync('$ROOT_DIR/themes/build-manifest.json','utf8')).version)")

if [ -z "${DEPLOY_TARGET:-}" ]; then
  sudo mkdir -p "$NGINX_THEME_DIR"
  sudo cp "$ROOT_DIR"/themes/* "$NGINX_THEME_DIR/"
  if [ -f "$NGINX_SITE_CONF" ]; then
    sudo sed -i -E "s#(/_?_theme/(skin\.css|skin\.js|ai-history\.js)\?)v=[a-zA-Z0-9_-]+#\1v=${HASH}#g" "$NGINX_SITE_CONF"
  fi
  sudo nginx -t && sudo systemctl reload nginx
  echo "[deploy] Deployed locally -> ?v=${HASH}"
else
  scp "$ROOT_DIR"/themes/* "${DEPLOY_TARGET}:/tmp/"
  ssh "${DEPLOY_TARGET}" "sudo mkdir -p '${NGINX_THEME_DIR}' && sudo mv /tmp/skin.css /tmp/skin.js /tmp/ai-history.js /tmp/sw.js /tmp/manifest.json /tmp/icon.svg /tmp/build-manifest.json '${NGINX_THEME_DIR}/' && sudo sed -i -E 's#(/_?_theme/(skin\.css|skin\.js|ai-history\.js)\?)v=[a-zA-Z0-9_-]+#\1v=${HASH}#g' '${NGINX_SITE_CONF}' && sudo nginx -t && sudo systemctl reload nginx"
  echo "[deploy] Deployed to ${DEPLOY_TARGET} -> ?v=${HASH}"
fi
