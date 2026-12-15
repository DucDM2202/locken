#!/usr/bin/env bash
# Khôi phục từ backup:  ./scripts/restore.sh [STAMP]
#   STAMP ví dụ 20261213-200000; bỏ trống = bản mới nhất trong ./backups
# Chạy được trên môi trường trống: cần .env, rồi script tự bật db và app.
set -euo pipefail
cd "$(dirname "$0")/.."

set -a; [ -f .env ] && . ./.env; set +a
BACKUP_DIR="${BACKUP_DIR:-./backups}"
STAMP="${1:-$(ls -1t "$BACKUP_DIR"/db-*.sql.gz | head -1 | sed -E 's/.*db-(.*)\.sql\.gz/\1/')}"
DB_FILE="$BACKUP_DIR/db-$STAMP.sql.gz"
UP_FILE="$BACKUP_DIR/uploads-$STAMP.tar"
[ -f "$DB_FILE" ] || { echo "Không thấy $DB_FILE"; exit 1; }
[ -f "$UP_FILE" ] || { echo "Không thấy $UP_FILE"; exit 1; }

echo "Sẽ GHI ĐÈ database và ảnh hiện tại bằng bản $STAMP."
read -r -p "Gõ 'yes' để tiếp tục: " ok
[ "$ok" = "yes" ] || { echo "Huỷ."; exit 1; }

docker compose up -d db
until docker compose exec -T db pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB" >/dev/null 2>&1; do sleep 1; done

# Dừng app để không ai ghi trong lúc khôi phục
docker compose stop app || true

echo "Khôi phục database…"
gunzip -c "$DB_FILE" | docker compose exec -T db psql -v ON_ERROR_STOP=1 -q -U "$POSTGRES_USER" -d "$POSTGRES_DB"

echo "Khôi phục ảnh…"
docker compose run --rm --no-deps -T --entrypoint sh app -c \
  'rm -rf /data/uploads/* && tar -C /data -xf -' < "$UP_FILE"

docker compose up -d app caddy
echo "Xong. Kiểm tra app tại https://$DOMAIN"
