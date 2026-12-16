import { assertCanViewCheckin, HttpError, requireUser, withErrors } from "@/lib/authz";
import { addComment, listComments } from "@/lib/comments";

export const GET = withErrors(async (_req: Request, ctx: RouteContext<"/api/checkins/[id]/comments">) => {
  const me = await requireUser();
  const { id } = await ctx.params;
  await assertCanViewCheckin(me.id, id);
  return Response.json({ comments: await listComments(id, me.id) }, { headers: { "Cache-Control": "no-store" } });
});

/** { body } */
export const POST = withErrors(async (req: Request, ctx: RouteContext<"/api/checkins/[id]/comments">) => {
  const me = await requireUser();
  const { id } = await ctx.params;
  await assertCanViewCheckin(me.id, id);
  const { body } = (await req.json().catch(() => ({}))) as { body?: unknown };
  if (typeof body !== "string") throw new HttpError(400, "Write something first");
  await addComment(id, me, body);
  return Response.json({ comments: await listComments(id, me.id) }, { status: 201 });
});
