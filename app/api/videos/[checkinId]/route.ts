import { eq } from "drizzle-orm";
import { db } from "@/db";
import { checkins } from "@/db/schema";
import { assertCanViewCheckin, HttpError, requireUser, withErrors } from "@/lib/authz";
import { streamFileRange } from "@/lib/storage";

export const runtime = "nodejs";

/** Video của một check-in: chỉ người chung nhóm xem được, giống ảnh. Hỗ trợ Range để trình phát tua/đệm. */
export const GET = withErrors(async (req: Request, ctx: RouteContext<"/api/videos/[checkinId]">) => {
  const me = await requireUser();
  const { checkinId } = await ctx.params;
  await assertCanViewCheckin(me.id, checkinId);

  const [row] = await db.select({ videoPath: checkins.videoPath }).from(checkins).where(eq(checkins.id, checkinId));
  if (!row?.videoPath) throw new HttpError(404, "Video not found");

  let file;
  try {
    file = await streamFileRange(row.videoPath, req.headers.get("range"));
  } catch {
    throw new HttpError(404, "Video not found");
  }
  const headers: Record<string, string> = {
    "Content-Type": "video/mp4",
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, max-age=86400",
    "Last-Modified": file.mtime.toUTCString(),
  };
  if (file.range === "unsatisfiable") {
    return new Response(null, { status: 416, headers: { ...headers, "Content-Range": `bytes */${file.size}` } });
  }
  if (file.range) {
    const { start, end } = file.range;
    return new Response(file.stream, {
      status: 206,
      headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${file.size}`, "Content-Length": String(end - start + 1) },
    });
  }
  return new Response(file.stream, { headers: { ...headers, "Content-Length": String(file.size) } });
});
