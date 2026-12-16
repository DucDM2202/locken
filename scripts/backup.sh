#!/usr/bin/env bash
# Backup DB (pg_dump nén gzip) + thư mục ảnh (tar). Giữ 7 bản DB, 2 bản ảnh (KEEP, KEEP_UPLOADS).
#
# Chạy trên server, trong thư mục repo:  ./scripts/backup.sh
# Crontab (3h sáng giờ VN mỗi đêm; server để UTC thì 3h VN = 20h UTC):
#   0 20 * * * cd /opt/locken && ./scripts/backup.sh >> /var/log/locken-backup.log 2>&1
#
# Sao lưu RA NGOÀI server (bắt buộc, vì server hỏng là mất cả backup):
#   đặt BACKUP_REMOTE=user@host:/path/locken-backups trong .env  → script tự rsync.
set -euo pipefail
cd "$(dirname "$0")/.."

set -a; [ -f .env ] && . ./.env; set +a
BACKUP_DIR="${BACKUP_DIR:-./backups}"
KEEP="${KEEP:-7}"
# Ảnh/video nặng hơn DB nhiều: mặc định giữ ít bản hơn (ổ đĩa nhỏ)
KEEP_UPLOADS="${KEEP_UPLOADS:-2}"
STAMP="$(date -u +%Y%m%d-%H%M%S)"
mkdir -p "$BACKUP_DIR"

echo "[$(date -u)] Backup $STAMP"

# 1) Database: dump từ bên trong container db (cổng 5432 không mở ra ngoài)
docker compose exec -T db pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --no-owner --clean --if-exists \
  | gzip -9 > "$BACKUP_DIR/db-$STAMP.sql.gz.tmp"
mv "$BACKUP_DIR/db-$STAMP.sql.gz.tmp" "$BACKUP_DIR/db-$STAMP.sql.gz"

# 2) Ảnh: tar thư mục /data/uploads trong container app
docker compose exec -T app tar -C /data -cf - uploads > "$BACKUP_DIR/uploads-$STAMP.tar.tmp"
mv "$BACKUP_DIR/uploads-$STAMP.tar.tmp" "$BACKUP_DIR/uploads-$STAMP.tar"

# 3) Giữ KEEP bản DB, KEEP_UPLOADS bản ảnh gần nhất
ls -1t "$BACKUP_DIR"/db-*.sql.gz 2>/dev/null | tail -n +$((KEEP + 1)) | xargs -r rm -f
ls -1t "$BACKUP_DIR"/uploads-*.tar 2>/dev/null | tail -n +$((KEEP_UPLOADS + 1)) | xargs -r rm -f

# 4) Đẩy ra ngoài server
if [ -n "${BACKUP_REMOTE:-}" ]; then
  rsync -a --delete "$BACKUP_DIR/" "$BACKUP_REMOTE/"
  echo "Đã rsync tới $BACKUP_REMOTE"
fi

du -sh "$BACKUP_DIR"/db-$STAMP.sql.gz "$BACKUP_DIR"/uploads-$STAMP.tar
echo "Xong."
