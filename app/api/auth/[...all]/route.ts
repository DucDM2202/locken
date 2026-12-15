import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth";

// Route của Better Auth: tự kiểm tra phiên/quyền bên trong (đăng nhập, đăng ký, xoá tài khoản...).
const handler = toNextJsHandler(auth);

/**
 * App Android (okhttp) tự lưu cookie phiên và gửi lại ở lần đăng nhập sau, nhưng app native không gửi
 * header Origin → Better Auth chặn với "Missing or null Origin" (chống CSRF khi có cookie).
 * App xác thực bằng Bearer token, không cần cookie: với POST không có Origin thì bỏ Cookie đi.
 * Trình duyệt luôn gửi Origin khi POST, nên kiểm tra CSRF cho web vẫn giữ nguyên.
 */
function dropCookieWithoutOrigin(req: Request): Request {
  if (req.headers.has("origin") || !req.headers.has("cookie")) return req;
  const headers = new Headers(req.headers);
  headers.delete("cookie");
  return new Request(req, { headers });
}

export const GET = handler.GET;
export const POST = (req: Request) => handler.POST(dropCookieWithoutOrigin(req));
