import { eq } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/schema";
import { HttpError, requireUser, sharesGroup, withErrors } from "@/lib/authz";
import { streamFile } from "@/lib/storage";

export const runtime = "nodejs";

/** Ảnh đại diện: chỉ chính mình và người chung nhóm xem được. */
export const GET = withErrors(async (_req: Request, ctx: RouteContext<"/api/avatars/[userId]">) => {
  const me = await requireUser();
  const { userId } = await ctx.params;
  if (!(await sharesGroup(me.id, userId))) throw new HttpError(403, "You can't view this picture");
  const [u] = await db.select({ avatarPath: user.avatarPath }).from(user).where(eq(user.id, userId));
  if (!u?.avatarPath) throw new HttpError(404, "No profile picture");
  let file;
  try {
    file = await streamFile(u.avatarPath);
  } catch {
    throw new HttpError(404, "No profile picture");
  }
  return new Response(file.stream, {
    headers: {
      "Content-Type": "image/webp",
      "Content-Length": String(file.size),
      // URL có ?v=<khoá> đổi theo mỗi lần đổi ảnh, nên cache lâu được
      "Cache-Control": "private, max-age=604800",
    },
  });
});
