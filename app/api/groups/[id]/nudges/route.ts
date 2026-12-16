import { assertGroupMember, HttpError, requireUser, withErrors } from "@/lib/authz";
import { sendNudge } from "@/lib/nudges";

/** Chọc một thành viên chưa học hôm nay: { toUserId } */
export const POST = withErrors(async (req: Request, ctx: RouteContext<"/api/groups/[id]/nudges">) => {
  const me = await requireUser();
  const { id } = await ctx.params;
  await assertGroupMember(me.id, id);
  const body = (await req.json().catch(() => ({}))) as { toUserId?: unknown };
  if (typeof body.toUserId !== "string" || !body.toUserId) throw new HttpError(400, "Pick someone to nudge");
  return Response.json(await sendNudge(id, me, body.toUserId));
});
