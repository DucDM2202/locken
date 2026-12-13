import { assertCanViewCheckin, HttpError, requireUser, withErrors } from "@/lib/authz";
import { getCheckinItem } from "@/lib/queries";

export const GET = withErrors(async (_req: Request, ctx: RouteContext<"/api/checkins/[id]">) => {
  const me = await requireUser();
  const { id } = await ctx.params;
  await assertCanViewCheckin(me.id, id);
  const item = await getCheckinItem(id, me.id);
  if (!item) throw new HttpError(404, "Không tìm thấy");
  return Response.json(item, { headers: { "Cache-Control": "no-store" } });
});
