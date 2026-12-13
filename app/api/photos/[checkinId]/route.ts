import { eq } from "drizzle-orm";
import { db } from "@/db";
import { checkins } from "@/db/schema";
import { assertCanViewCheckin, HttpError, requireUser, withErrors } from "@/lib/authz";
import { streamFile } from "@/lib/storage";

export const runtime = "nodejs";

export const GET = withErrors(
  async (req: Request, ctx: RouteContext<"/api/photos/[checkinId]">) => {
    const me = await requireUser();
    const { checkinId } = await ctx.params;
    await assertCanViewCheckin(me.id, checkinId);

    const size = new URL(req.url).searchParams.get("size") === "thumb" ? "thumb" : "full";
    const [row] = await db
      .select({ photoPath: checkins.photoPath, thumbPath: checkins.thumbPath })
      .from(checkins)
      .where(eq(checkins.id, checkinId));
    if (!row) throw new HttpError(404, "Không tìm thấy ảnh");

    const rel = size === "thumb" ? row.thumbPath : row.photoPath;
    let file;
    try {
      file = await streamFile(rel);
    } catch {
      throw new HttpError(404, "Không tìm thấy file ảnh");
    }
    return new Response(file.stream, {
      headers: {
        "Content-Type": size === "thumb" ? "image/webp" : "image/jpeg",
        "Content-Length": String(file.size),
        "Cache-Control": "private, max-age=86400",
        "Last-Modified": file.mtime.toUTCString(),
      },
    });
  },
);
