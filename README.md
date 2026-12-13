# StudyLocket

Mỗi ngày một ảnh chụp trực tiếp làm bằng chứng đã học tiếng Anh; cả nhóm (2–10 người) xem feed,
lịch ảnh và streak. PWA tự host bằng Docker Compose (Next.js + Postgres + Caddy).

## Chạy trên máy

```bash
cp .env.example .env.local        # sửa DATABASE_URL thành localhost, UPLOAD_DIR=./.data/uploads
npm install
npm run db:up                     # Postgres 16 trong Docker, cổng 127.0.0.1:5432
npm run dev                       # migration tự chạy khi khởi động
```

`.env.local` tối thiểu khi dev:

```
DATABASE_URL=postgres://locken:locken@localhost:5432/locken
BETTER_AUTH_SECRET=<chuỗi ngẫu nhiên>
BETTER_AUTH_URL=http://localhost:3000
UPLOAD_DIR=./.data/uploads
```

Camera trên điện thoại cần HTTPS: dùng `cloudflared tunnel --url http://localhost:3000` (hoặc ngrok)
và đặt `BETTER_AUTH_URL` thành URL của tunnel; hoặc deploy thẳng lên server.

Test streak: `npm test` (dùng database `locken_test`, tự tạo và migrate).

## Deploy lên VPS (Ubuntu)

1. Cài Docker + Docker Compose, mở cổng 80 và 443, trỏ tên miền (bản ghi A) về IP server.
2. ```bash
   git clone <repo> /opt/locken && cd /opt/locken
   cp .env.example .env && nano .env     # DOMAIN, mật khẩu Postgres, BETTER_AUTH_SECRET, BETTER_AUTH_URL
   ./deploy.sh
   ```
   `BETTER_AUTH_SECRET`: `openssl rand -base64 32`. Mật khẩu trong `DATABASE_URL` phải khớp `POSTGRES_PASSWORD`.
3. Mở `https://DOMAIN` trên điện thoại. Caddy tự cấp SSL.

Lần sau cập nhật: `./deploy.sh` (git pull + build lại).

## Backup

```bash
./scripts/backup.sh               # pg_dump gzip + tar ảnh vào ./backups, giữ 7 bản
./scripts/restore.sh [STAMP]      # khôi phục (mặc định bản mới nhất), chạy được trên server trống
```

Crontab (server để giờ UTC; 20:00 UTC = 03:00 giờ VN):

```
0 20 * * * cd /opt/locken && ./scripts/backup.sh >> /var/log/locken-backup.log 2>&1
```

Đặt `BACKUP_REMOTE=user@host:/duong/dan` trong `.env` để script rsync bản backup ra ngoài server.
Thử `restore.sh` ít nhất một lần trước khi cần dùng thật.

## Kiến trúc

```
Điện thoại (PWA) ──HTTPS──► caddy :443 ──► app :3000 (Next.js: UI + API + SSE)
                                              ├── /data/uploads (volume ảnh)
                                              └── db :5432 (Postgres 16, chỉ trong mạng Docker)
```

Xem [CLAUDE.md](CLAUDE.md) cho quy tắc code và bản đồ file.
