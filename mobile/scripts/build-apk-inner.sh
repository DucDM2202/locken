#!/usr/bin/env bash
# Chạy BÊN TRONG container node:22-slim (xem build-apk-docker.sh)
set -euo pipefail
export ANDROID_HOME=/sdk JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64
apt-get update -qq && apt-get install -y -qq openjdk-17-jdk-headless wget unzip git >/dev/null
if [ ! -x /sdk/cmdline-tools/latest/bin/sdkmanager ]; then
  wget -q https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip -O /tmp/clt.zip
  mkdir -p /sdk/cmdline-tools && unzip -q /tmp/clt.zip -d /sdk/cmdline-tools && mv /sdk/cmdline-tools/cmdline-tools /sdk/cmdline-tools/latest
fi
# `yes` bị SIGPIPE khi sdkmanager đọc xong → bỏ qua mã lỗi của pipe
yes 2>/dev/null | /sdk/cmdline-tools/latest/bin/sdkmanager --licenses >/dev/null || true

cd /app
npm ci --no-audit --no-fund
npx expo prebuild -p android --no-install --clean

# Bộ nhớ: Gradle + Kotlin + Metro chạy chung dễ vượt 4 GB → 1 worker, heap nhỏ
sed -i -e '/^org.gradle.jvmargs=/d' -e '/^org.gradle.workers.max=/d' -e '/^org.gradle.daemon=/d' -e '/^kotlin.compiler.execution.strategy=/d' android/gradle.properties
printf '\norg.gradle.jvmargs=-Xmx1792m -XX:MaxMetaspaceSize=640m\norg.gradle.workers.max=1\norg.gradle.daemon=false\nkotlin.compiler.execution.strategy=in-process\n' >> android/gradle.properties
export NODE_OPTIONS=--max-old-space-size=1536

# armeabi-v7a cho máy Android 32-bit (vd. Samsung A11), arm64-v8a cho máy 64-bit
cd android && ./gradlew assembleRelease -PreactNativeArchitectures=armeabi-v7a,arm64-v8a --no-daemon
