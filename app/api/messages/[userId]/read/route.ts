import { requireUser, withErrors } from "@/lib/authz";
import { markThreadRead } from "@/lib/messages";

/** Đánh dấu đã đọc mọi tin userId gửi cho tôi. */
export const POST = withErrors(async (_req: Request, ctx: RouteContext<"/api/messages/[userId]/read">) => {
  const me = await requireUser();
  const { userId } = await ctx.params;
  await markThreadRead(me.id, userId);
  return Response.json({ ok: true });
});
