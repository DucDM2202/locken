@AGENTS.md

# Streakly — app check-in việc học cho nhóm nhỏ

App điện thoại: 2–10 người mỗi ngày chụp 1 ảnh trực tiếp (kiểu Locket) làm bằng chứng đã học,
kèm caption, nhãn kỹ năng, số phút. Cả nhóm xem feed, lịch ảnh và streak.

Repo gồm hai phần:
- **Thư mục gốc = server (backend API)**: Next.js 16 chỉ dùng route handler, không còn giao diện web.
  Chỉ có vài trang công khai: `/` (giới thiệu), `/join/[code]` (link mời khi chưa cài app),
  `/privacy`, `/delete-account` (Google Play bắt buộc).
- **`mobile/`** = app Android/iOS bằng Expo (xem mobile/AGENTS.md, mobile/README.md).

Hosting: tự host trên 1 VPS bằng Docker Compose (app, db, caddy).
Không dùng Supabase, Firebase hay dịch vụ backend bên ngoài.

Stack server: Next.js 16 App Router + TypeScript (output standalone), PostgreSQL 16, Drizzle ORM +
drizzle-kit, Better Auth (email + mật khẩu, plugin bearer cho app), sharp để xử lý ảnh, SSE cho
realtime, Caddy cho HTTPS.

## Quy tắc
- Text hiển thị (app, trang công khai, thông báo lỗi API) bằng tiếng Anh. Comment trong code vẫn viết tiếng Việt.
- App chỉ chụp trực tiếp bằng camera (expo-camera), không bao giờ cho chọn ảnh từ thư viện.
- "Ngày học" (study_date) do Postgres tính theo Asia/Ho_Chi_Minh, client không gửi.
- Mọi route handler phải gọi hàm trong lib/authz.ts trước khi đọc/ghi dữ liệu. Không có ngoại lệ
  (trừ dữ liệu công khai có chủ đích, như /api/assetlinks, và phải ghi chú lý do).
- App xác thực bằng header `Authorization: Bearer <token>`; requireUser() đọc được cả token lẫn cookie.
- Ảnh lưu ở UPLOAD_DIR (/data/uploads), không bao giờ trong public/. Chỉ trả ảnh
  qua /api/photos/[id] sau khi kiểm tra quyền.
- Thay đổi database = sửa db/schema.ts rồi `npm run db:generate`. Migration tự chạy khi server khởi động.
- Mọi cấu hình qua biến môi trường, cập nhật .env.example khi thêm biến.
- Không thêm thư viện mới nếu chưa hỏi.
- `lib/skills.ts` (server) và `mobile/src/lib/skills.ts` phải giống nhau.

## Ghi chú về Next.js 16 trong repo này
- Không có `proxy.ts` (middleware): API tự trả 401/403.
- `params` là Promise; dùng type toàn cục `PageProps<"/route">`, `RouteContext<"/api/...">`
  (sinh bằng `npx next typegen`, đã có trong `npm run typecheck`).

## Bản đồ code (server)
- `db/schema.ts` — bảng Better Auth + groups, group_members, checkins, reactions
- `lib/authz.ts` — requireUser, assertGroupMember, canViewCheckin, withErrors
- `lib/auth.ts` — Better Auth (bearer, xoá tài khoản kèm xoá ảnh)
- `lib/streak.ts` — getUserStreak, getGroupStreak (SQL thuần)
- `lib/queries.ts` — truy vấn đọc (feed, lịch, nhóm); nơi gọi tự kiểm tra quyền
- `lib/groups.ts`, `lib/calendar.ts` — tạo/vào/rời nhóm, đổi tên, dữ liệu lịch
- `lib/events.ts` — EventEmitter trong process cho SSE
- `lib/storage.ts` — sharp + ghi/đọc file trong UPLOAD_DIR
- `app/api/*` — me, groups, invites, checkins, reactions, photos, feed, calendar, SSE events, assetlinks
- `app/privacy`, `app/delete-account`, `app/join/[code]`, `app/page.tsx` — trang công khai (CSS thuần)

## Lệnh
- Server: `npm run db:up` (Postgres dev trong Docker), `npm run dev`, `npm test`, `npm run lint`, `npm run typecheck`
- App: `cd mobile && npx expo start`, `npm run build:apk`, `npm run build:aab`
- Trên VPS (không có Node/SDK): `mobile/scripts/build-apk-docker.sh` (APK), `mobile/scripts/dev-server.sh` (Expo Go)
- VPS dùng chung nginx: `COMPOSE_FILE=docker-compose.yml:docker-compose.vps.yml` trong `.env` (không chạy caddy)
- `npm run clean` (gốc) / `cd mobile && npm run clean` — xoá file build (tạo lại được) khi thư mục quá nặng
