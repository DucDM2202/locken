import { assertGroupMember, requireUser, withErrors } from "@/lib/authz";
import { leaveGroup } from "@/lib/groups";

/** Rời nhóm */
export const DELETE = withErrors(async (_req: Request, ctx: RouteContext<"/api/groups/[id]/membership">) => {
  const me = await requireUser();
  const { id } = await ctx.params;
  await assertGroupMember(me.id, id);
  await leaveGroup(me.id, id);
  return Response.json({ ok: true });
});
