#!/usr/bin/env bash
# Chạy Expo dev server (Metro) trên VPS cho Expo Go, không cần cài Node/npm lên máy:
# dùng container node:22-slim + node_modules (Linux) đã cài trong /root/android-build/src.
# Điện thoại mở qua https://dev.171-244-63-171.sslip.io (nginx -> 127.0.0.1:8081).
# Sửa code rồi lưu file: app trên điện thoại tự cập nhật. Ctrl+C để dừng.
set -euo pipefail
cd "$(dirname "$0")/.."
NM="${ANDROID_BUILD_DIR:-/root/android-build}/src/node_modules"
[ -d "$NM" ] || { echo "Chưa có $NM (chạy mobile/scripts/build-apk-docker.sh một lần)"; exit 1; }
exec docker run --rm -it --name streakly-metro \
  -p 127.0.0.1:8081:8081 \
  -v "$PWD:/app" -v "$NM:/app/node_modules" -w /app \
  -e EXPO_PUBLIC_API_URL=https://study.171-244-63-171.sslip.io \
  -e EXPO_PACKAGER_PROXY_URL=https://dev.171-244-63-171.sslip.io \
  -e EXPO_NO_TELEMETRY=1 \
  node:22-slim npx expo start --go --port 8081 "$@"
