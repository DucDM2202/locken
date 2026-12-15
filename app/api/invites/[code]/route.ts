import { eq } from "drizzle-orm";
import { db } from "@/db";
import { groups } from "@/db/schema";
import { HttpError, requireUser, withErrors } from "@/lib/authz";
import { normalizeInviteCode } from "@/lib/invite";
import { getGroupMembers } from "@/lib/queries";

/** Xem trước lời mời: ai có mã mời (đã đăng nhập) đều xem được tên nhóm và thành viên, như trang /join/[code]. */
export const GET = withErrors(async (_req: Request, ctx: RouteContext<"/api/invites/[code]">) => {
  const me = await requireUser();
  const code = normalizeInviteCode((await ctx.params).code);
  const [g] = await db.select({ id: groups.id, name: groups.name }).from(groups).where(eq(groups.inviteCode, code));
  if (!g) throw new HttpError(404, "Invalid invite link, or the group was deleted");
  const members = await getGroupMembers(g.id);
  return Response.json({
    group: g,
    code,
    members: members.map((m) => ({ id: m.id, name: m.name, role: m.role })),
    isMember: members.some((m) => m.id === me.id),
  });
});
