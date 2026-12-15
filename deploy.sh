#!/usr/bin/env bash
# Chạy trên server, trong thư mục repo
set -euo pipefail
cd "$(dirname "$0")"
git pull --ff-only
# Build trước rồi mới thay container: app chỉ gián đoạn vài giây
docker compose build
docker compose up -d
docker image prune -f
docker compose ps
