#!/usr/bin/env bash
# Chạy trên server, trong thư mục repo
set -euo pipefail
cd "$(dirname "$0")"
git pull --ff-only
docker compose up -d --build
docker image prune -f
docker compose ps
