import { assertGroupMember, requireUser, withErrors } from "@/lib/authz";
import { getCalendarData } from "@/lib/calendar";

export const GET = withErrors(async (_req: Request, ctx: RouteContext<"/api/groups/[id]/calendar">) => {
  const me = await requireUser();
  const { id } = await ctx.params;
  await assertGroupMember(me.id, id);
  return Response.json(await getCalendarData(id, me.id), { headers: { "Cache-Control": "no-store" } });
});
