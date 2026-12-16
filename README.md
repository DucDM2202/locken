# Streakly

App điện thoại để 2–10 người mỗi ngày chụp một ảnh trực tiếp làm bằng chứng đã học;
cả nhóm xem feed, lịch ảnh và streak.

```
mobile/   app Android (Expo / React Native)  → xem mobile/README.md
(gốc)     server: API + database + lưu ảnh, tự host bằng Docker Compose
```

```
App điện thoại ──HTTPS──► caddy :443 ──► app :3000 (Next.js: API + SSE)
                                           ├── /data/uploads (volume ảnh)
                                           └── db :5432 (Postgres 16, chỉ trong mạng Docker)
```

## Chạy server trên máy

```bash
npm install
npm run db:up                     # Postgres 16 trong Docker, cổng 127.0.0.1:5432
npm run dev                       # http://localhost:3000, migration tự chạy khi khởi động
```

`.env.local` tối thiểu:

```
DATABASE_URL=postgres://locken:locken@localhost:5432/locken
BETTER_AUTH_SECRET=<chuỗi ngẫu nhiên>
BETTER_AUTH_URL=http://localhost:3000
UPLOAD_DIR=./.data/uploads
```

Test streak: `npm test` (database `locken_test`, tự tạo và migrate).

## Deploy server lên VPS (Ubuntu)

1. Cài Docker + Docker Compose, mở cổng 80 và 443, trỏ tên miền (bản ghi A) về IP server.
2. ```bash
   git clone <repo> /opt/locken && cd /opt/locken
   cp .env.example .env && nano .env     # DOMAIN, mật khẩu Postgres, BETTER_AUTH_SECRET, BETTER_AUTH_URL, CONTACT_EMAIL
   ./deploy.sh
   ```
   `BETTER_AUTH_SECRET`: `openssl rand -base64 32`. Mật khẩu trong `DATABASE_URL` phải khớp `POSTGRES_PASSWORD`.
3. Mở `https://DOMAIN` thấy trang giới thiệu là xong. Đặt `EXPO_PUBLIC_API_URL=https://DOMAIN` trong `mobile/.env` rồi build app.

Cập nhật: `./deploy.sh` (git pull + build lại).

### VPS đã có nginx (dùng chung với site khác)

Không chạy caddy; app mở ở `127.0.0.1:18010`, nginx + certbot lo HTTPS:

1. Trong `.env`: `COMPOSE_FILE=docker-compose.yml:docker-compose.vps.yml` (bỏ caddy, xem file đó).
2. Site nginx `server_name DOMAIN` → `proxy_pass http://127.0.0.1:18010`, kèm `proxy_buffering off` và
   `proxy_read_timeout 1h` cho SSE; rồi `certbot --nginx -d DOMAIN`.
3. `./deploy.sh` như trên.

Phát APK trực tiếp (chưa lên Play): đặt file ở `/var/www/streakly-dl/Streakly.apk`, thêm vào nginx
`location = /download { alias /var/www/streakly-dl/Streakly.apk; default_type application/vnd.android.package-archive; }`
và `ANDROID_APK_URL=https://DOMAIN/download` trong `.env` (trang chủ và trang link mời hiện nút tải).

Chưa có tên miền thì dùng `<tên>.<IP-nối-bằng-gạch>.sslip.io` (tự trỏ về IP, certbot cấp SSL được).

## Backup

```bash
./scripts/backup.sh               # pg_dump gzip + tar ảnh/video vào ./backups, giữ 7 bản DB, 2 bản ảnh
./scripts/restore.sh [STAMP]      # khôi phục (mặc định bản mới nhất), chạy được trên server trống
```

Chạy hằng đêm bằng crontab (`0 20 * * *` nếu server để giờ UTC = 03:00 giờ VN):

```
0 20 * * * cd /opt/locken && ./scripts/backup.sh >> /var/log/locken-backup.log 2>&1
```

hoặc systemd timer nếu máy không có cron (VPS hiện tại: `/etc/systemd/system/locken-backup.{service,timer}`,
`OnCalendar=*-*-* 03:00:00`; xem `systemctl list-timers locken-backup.timer`).

Đặt `BACKUP_REMOTE=user@host:/duong/dan` trong `.env` để script rsync bản backup ra ngoài server.

Xem [CLAUDE.md](CLAUDE.md) cho quy tắc code và bản đồ file.
