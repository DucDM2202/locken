import { HttpError, requireUser, withErrors } from "@/lib/authz";
import { getThread, sendMessage } from "@/lib/messages";

/** Tin nhắn giữa tôi và userId: chỉ lấy tin có tôi là người gửi/nhận, nên không cần quyền gì thêm. */
export const GET = withErrors(async (_req: Request, ctx: RouteContext<"/api/messages/[userId]">) => {
  const me = await requireUser();
  const { userId } = await ctx.params;
  return Response.json(await getThread(me.id, userId), { headers: { "Cache-Control": "no-store" } });
});

/** { body, checkinId? }: sendMessage() kiểm tra chung nhóm và quyền xem ảnh được trả lời. */
export const POST = withErrors(async (req: Request, ctx: RouteContext<"/api/messages/[userId]">) => {
  const me = await requireUser();
  const { userId } = await ctx.params;
  const { body, checkinId } = (await req.json().catch(() => ({}))) as { body?: unknown; checkinId?: unknown };
  if (typeof body !== "string") throw new HttpError(400, "Write something first");
  const msg = await sendMessage(me, userId, body, typeof checkinId === "string" ? checkinId : null);
  return Response.json(msg, { status: 201 });
});
