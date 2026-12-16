import { eq } from "drizzle-orm";
import { db } from "@/db";
import { checkins } from "@/db/schema";
import { assertCanViewCheckin, HttpError, requireUser, withErrors } from "@/lib/authz";
import { streamFile } from "@/lib/storage";

export const runtime = "nodejs";

/** Voice note của một check-in: chỉ người chung nhóm nghe được, giống ảnh. */
export const GET = withErrors(async (_req: Request, ctx: RouteContext<"/api/voice/[checkinId]">) => {
  const me = await requireUser();
  const { checkinId } = await ctx.params;
  await assertCanViewCheckin(me.id, checkinId);

  const [row] = await db.select({ voicePath: checkins.voicePath }).from(checkins).where(eq(checkins.id, checkinId));
  if (!row?.voicePath) throw new HttpError(404, "Voice note not found");

  let file;
  try {
    file = await streamFile(row.voicePath);
  } catch {
    throw new HttpError(404, "Voice note not found");
  }
  return new Response(file.stream, {
    headers: {
      "Content-Type": "audio/mp4",
      "Content-Length": String(file.size),
      "Cache-Control": "private, max-age=86400",
      "Last-Modified": file.mtime.toUTCString(),
    },
  });
});
