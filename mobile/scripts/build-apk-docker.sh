#!/usr/bin/env bash
# Build APK release trong Docker, không cần cài JDK/Android SDK/Node lên máy (dùng trên VPS).
#   mobile/scripts/build-apk-docker.sh          → $WORK/Streakly.apk
# WORK (mặc định /root/android-build) giữ SDK, cache Gradle/npm và bản copy source (~8 GB, xoá được).
# Đọc mobile/.env nếu có (EXPO_PUBLIC_API_URL phải là https, ANDROID_PACKAGE, ANDROID_VERSION_CODE).
set -euo pipefail
MOBILE="$(cd "$(dirname "$0")/.." && pwd)"
WORK="${ANDROID_BUILD_DIR:-/root/android-build}"
mkdir -p "$WORK"/{src,sdk,gradle,npm}

# Copy source (giữ node_modules và android/ cũ trong $WORK để build lại nhanh)
tar -C "$MOBILE" --exclude=./node_modules --exclude=./android --exclude=./.expo --exclude=.DS_Store -cf - . | tar -C "$WORK/src" -xf -

# Máy chủ 8 GB RAM dùng chung: giới hạn container để không làm chết app khác
docker run --rm --memory 4600m --memory-swap 5600m \
  -v "$WORK/src:/app" -v "$WORK/sdk:/sdk" -v "$WORK/gradle:/root/.gradle" -v "$WORK/npm:/root/.npm" \
  -v "$MOBILE/scripts/build-apk-inner.sh:/build-inner.sh:ro" node:22-slim bash /build-inner.sh

cp "$WORK/src/android/app/build/outputs/apk/release/app-release.apk" "$WORK/Streakly.apk"
ls -lh "$WORK/Streakly.apk"
