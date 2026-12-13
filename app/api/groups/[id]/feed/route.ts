import { assertGroupMember, requireUser, withErrors } from "@/lib/authz";
import { getGroupFeed } from "@/lib/queries";

export const GET = withErrors(async (req: Request, ctx: RouteContext<"/api/groups/[id]/feed">) => {
  const me = await requireUser();
  const { id } = await ctx.params;
  await assertGroupMember(me.id, id);
  const cursor = new URL(req.url).searchParams.get("cursor");
  const data = await getGroupFeed(id, me.id, { cursor, limit: 10 });
  return Response.json(data, { headers: { "Cache-Control": "no-store" } });
});
