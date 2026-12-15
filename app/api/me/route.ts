import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { checkins } from "@/db/schema";
import { requireUser, withErrors } from "@/lib/authz";
import { updateName } from "@/lib/groups";
import { getUserGroups } from "@/lib/queries";
import { getUserStreak } from "@/lib/streak";

/** Thông tin cho app native: tôi, các nhóm, streak, hôm nay đã học chưa. */
export const GET = withErrors(async () => {
  const me = await requireUser();
  const [groups, streak, today] = await Promise.all([
    getUserGroups(me.id),
    getUserStreak(me.id),
    db.$count(
      checkins,
      and(eq(checkins.userId, me.id), eq(checkins.studyDate, sql`(now() at time zone 'Asia/Ho_Chi_Minh')::date`)),
    ),
  ]);
  return Response.json(
    { user: { id: me.id, name: me.name, email: me.email }, groups, streak, checkedToday: today > 0 },
    { headers: { "Cache-Control": "no-store" } },
  );
});

export const PATCH = withErrors(async (req: Request) => {
  const me = await requireUser();
  const body = (await req.json().catch(() => ({}))) as { name?: string };
  const name = await updateName(me.id, String(body.name ?? ""));
  return Response.json({ name });
});
