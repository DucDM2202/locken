@AGENTS.md

# StudyLocket — app check-in học tiếng Anh cho nhóm nhỏ

PWA mobile-first: 2–10 người mỗi ngày chụp 1 ảnh trực tiếp (kiểu Locket)
làm bằng chứng đã học, kèm caption, nhãn kỹ năng, số phút. Cả nhóm xem feed,
lịch ảnh và streak.

Hosting: tự host trên 1 VPS bằng Docker Compose (app, db, caddy).
Không dùng Supabase, Firebase hay dịch vụ backend bên ngoài.

Stack: Next.js 16 App Router + TypeScript (output standalone), Tailwind v4 + shadcn/ui
(base-nova, @base-ui/react), PostgreSQL 16, Drizzle ORM + drizzle-kit, Better Auth
(email + mật khẩu), sharp để xử lý ảnh, SSE cho realtime, Caddy cho HTTPS.

## Quy tắc
- Giao diện mobile-first, dark mode mặc định, nút chính ở nửa dưới màn hình.
- Text hiển thị bằng tiếng Việt.
- Chỉ chụp bằng getUserMedia, không bao giờ cho chọn ảnh từ thư viện (không dùng `<input type=file>`).
- "Ngày học" (study_date) do Postgres tính theo Asia/Ho_Chi_Minh, client không gửi.
- Mọi route handler/server action phải gọi hàm trong lib/authz.ts trước khi
  đọc/ghi dữ liệu. Không có ngoại lệ.
- Ảnh lưu ở UPLOAD_DIR (/data/uploads), không bao giờ trong public/. Chỉ trả ảnh
  qua /api/photos/[id] sau khi kiểm tra quyền.
- Thay đổi database = sửa db/schema.ts rồi `npm run db:generate`. Migration tự chạy khi app khởi động.
- Mọi cấu hình qua biến môi trường, cập nhật .env.example khi thêm biến.
- Không thêm thư viện mới nếu chưa hỏi.

## Ghi chú về Next.js 16 trong repo này
- `middleware` giờ tên là `proxy.ts` (chỉ kiểm tra lạc quan có cookie phiên).
- `cacheComponents` đang TẮT: mọi trang đều dynamic, không cần Suspense/`use cache`.
- `params`/`searchParams` là Promise; dùng type toàn cục `PageProps<"/route">`,
  `LayoutProps`, `RouteContext<"/api/...">` (sinh bằng `npx next typegen`).

## Bản đồ code
- `db/schema.ts` — bảng Better Auth + groups, group_members, checkins, reactions
- `lib/authz.ts` — requireUser, requirePageUser, assertGroupMember, canViewCheckin, withErrors
- `lib/streak.ts` — getUserStreak, getGroupStreak (SQL thuần)
- `lib/queries.ts` — truy vấn đọc (feed, lịch, nhóm); nơi gọi tự kiểm tra quyền
- `lib/events.ts` — EventEmitter trong process cho SSE
- `lib/storage.ts` — sharp + ghi/đọc file trong UPLOAD_DIR
- `app/api/*` — checkins, photos, reactions, feed, SSE events
- `app/actions.ts` — server actions: tạo/vào/rời nhóm, sửa tên
- `components/camera/*` — màn hình chụp

## Lệnh
- `npm run db:up` — Postgres dev (Docker), `npm run dev`
- `npm test` — Vitest với Postgres thật (database locken_test)
- `npm run lint`, `npm run typecheck`
