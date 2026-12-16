#!/usr/bin/env bash
# Build web app (bản cho iPhone qua Safari) và đưa lên nginx tại https://<server>/app
# Dùng node_modules (Linux) đã cài trong /root/android-build/src như các script khác; không cần Node trên máy.
#   mobile/scripts/build-web-docker.sh            # build + copy vào /var/www/streakly-web/app
#   WEB_ROOT=/duong/dan mobile/scripts/build-web-docker.sh
set -euo pipefail
cd "$(dirname "$0")/.."
NM="${ANDROID_BUILD_DIR:-/root/android-build}/src/node_modules"
WEB_ROOT="${WEB_ROOT:-/var/www/streakly-web}"
[ -d "$NM" ] || { echo "Chưa có $NM (chạy mobile/scripts/build-apk-docker.sh một lần)"; exit 1; }

docker run --rm -v "$PWD:/app" -v "$NM:/app/node_modules" -w /app \
  -e EXPO_BASE_URL=/app -e EXPO_NO_TELEMETRY=1 -e NODE_OPTIONS=--max-old-space-size=1536 \
  node:22-slim bash -c 'set -a; [ -f .env ] && . ./.env; set +a; rm -rf dist; npx expo export -p web --output-dir dist'

# Đổi bản mới một lần (tránh nửa cũ nửa mới khi đang có người mở)
rm -rf "$WEB_ROOT/app.new" && mkdir -p "$WEB_ROOT" && cp -r dist "$WEB_ROOT/app.new"
rm -rf "$WEB_ROOT/app.old"; [ -d "$WEB_ROOT/app" ] && mv "$WEB_ROOT/app" "$WEB_ROOT/app.old"
mv "$WEB_ROOT/app.new" "$WEB_ROOT/app" && rm -rf "$WEB_ROOT/app.old"
du -sh "$WEB_ROOT/app"
