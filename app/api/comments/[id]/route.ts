import { HttpError, isUuid, requireUser, withErrors } from "@/lib/authz";
import { deleteComment } from "@/lib/comments";

/** Xoá bình luận: deleteComment() chỉ cho người viết hoặc chủ ảnh. */
export const DELETE = withErrors(async (_req: Request, ctx: RouteContext<"/api/comments/[id]">) => {
  const me = await requireUser();
  const { id } = await ctx.params;
  if (!isUuid(id)) throw new HttpError(400, "Invalid id");
  await deleteComment(id, me.id);
  return Response.json({ ok: true });
});
