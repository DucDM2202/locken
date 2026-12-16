@AGENTS.md

# Streakly — app check-in việc học cho nhóm nhỏ

App điện thoại: 2–10 người mỗi ngày chụp 1 ảnh trực tiếp (kiểu Locket) làm bằng chứng đã học,
kèm caption, nhãn kỹ năng, số phút. Cả nhóm xem feed, lịch ảnh và streak.

Repo gồm hai phần:
- **Thư mục gốc = server (backend API)**: Next.js 16 chỉ dùng route handler, không còn giao diện web.
  Chỉ có vài trang công khai: `/` (giới thiệu), `/join/[code]` (link mời khi chưa cài app),
  `/privacy`, `/delete-account` (Google Play bắt buộc).
- **`mobile/`** = app Android/iOS bằng Expo (xem mobile/AGENTS.md, mobile/README.md). Cùng code đó export
  ra **web app cho iPhone** (Safari → Thêm vào Màn hình chính) ở `https://<server>/app`.
  Phần khác nhau nằm trong file `*.web.ts(x)` (Metro tự chọn): `lib/kv` (localStorage), `lib/upload`,
  `lib/alert` (confirm của trình duyệt), `lib/media`, `lib/reminders` (web: không có nhắc học),
  `components/live-camera` (web: getUserMedia + MediaRecorder mp4), `components/install-hint`.
  Không gọi thẳng `Alert.alert` / `SecureStore` / `new File(uri)`: dùng `showAlert`, `kv`, `appendFile`.

Hosting: tự host trên 1 VPS bằng Docker Compose (app, db, caddy).
Không dùng Supabase, Firebase hay dịch vụ backend bên ngoài.

Stack server: Next.js 16 App Router + TypeScript (output standalone), PostgreSQL 16, Drizzle ORM +
drizzle-kit, Better Auth (email + mật khẩu, plugin bearer cho app), sharp để xử lý ảnh, SSE cho
realtime, Caddy cho HTTPS.

## Quy tắc
- Text hiển thị (app, trang công khai, thông báo lỗi API) bằng tiếng Anh. Comment trong code vẫn viết tiếng Việt.
- Ảnh/video check-in chỉ chụp/quay trực tiếp bằng camera (expo-camera), không bao giờ cho chọn từ thư viện.
  Video tối đa 5 giây (app tạo ảnh bìa vuông bằng expo-video, gửi kèm như `photo`); video cũ hơn
  VIDEO_RETENTION_DAYS (mặc định 30) bị lib/video-retention.ts xoá, chỉ giữ ảnh bìa.
  Ngoại lệ duy nhất: ảnh đại diện được chọn từ thư viện (expo-image-picker, bộ chọn hệ thống, không xin quyền đọc thư viện).
- Nhắc học = thông báo cục bộ (expo-notifications, mobile/src/lib/reminders.ts); không dùng push/FCM.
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
- `db/schema.ts` — bảng Better Auth (user.avatar_path) + groups, group_members, checkins (ảnh + voice note hoặc video ≤ 5s), reactions, nudges, comments, messages
- `lib/authz.ts` — requireUser, assertGroupMember, canViewCheckin, withErrors
- `lib/auth.ts` — Better Auth (bearer, xoá tài khoản kèm xoá ảnh)
- `lib/streak.ts` — streak cá nhân/nhóm: SQL lấy ngày đã học, countStreak() đếm (freeze: mỗi tuần bỏ 1 ngày lẻ không mất streak)
- `lib/nudges.ts` — "chọc" bạn chưa học (chỉ trong app, không push; 1 lần/người/ngày/nhóm)
- `lib/comments.ts` — bình luận công khai dưới ảnh (chỉ hiện của người chung nhóm với người xem)
- `lib/messages.ts` — tin nhắn riêng 1-1 (chỉ giữa người chung nhóm, có thể kèm ảnh được trả lời); SSE qua kênh `user:<id>`, không qua kênh nhóm
- `lib/queries.ts` — truy vấn đọc (feed, lịch, nhóm); nơi gọi tự kiểm tra quyền
- `lib/groups.ts`, `lib/calendar.ts` — tạo/vào/rời nhóm, đổi tên, dữ liệu lịch
- `lib/events.ts` — EventEmitter trong process cho SSE
- `lib/storage.ts` — sharp + ghi/đọc file trong UPLOAD_DIR (ảnh, voice .m4a / video .mp4 kiểm tra chữ ký ftyp, Range)
- `lib/video-retention.ts` — dọn video cũ (chạy trong process từ instrumentation.ts, mỗi 6 giờ)
- `app/api/*` — me (+ avatar), avatars, groups, invites, checkins, reactions, comments, messages, photos, voice, videos, feed, calendar, nudges, SSE events, assetlinks
- `app/privacy`, `app/delete-account`, `app/join/[code]`, `app/page.tsx` — trang công khai (CSS thuần)

## Lệnh
- Server: `npm run db:up` (Postgres dev trong Docker), `npm run dev`, `npm test`, `npm run lint`, `npm run typecheck`
- App: `cd mobile && npx expo start`, `npm run build:apk`, `npm run build:aab`
- Trên VPS (không có Node/SDK): `mobile/scripts/build-apk-docker.sh` (APK → /download), `mobile/scripts/build-web-docker.sh`
  (web app → /app), `mobile/scripts/dev-server.sh` (Expo Go)
- VPS dùng chung nginx: `COMPOSE_FILE=docker-compose.yml:docker-compose.vps.yml` trong `.env` (không chạy caddy)
- `npm run clean` (gốc) / `cd mobile && npm run clean` — xoá file build (tạo lại được) khi thư mục quá nặng
