import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { checkins, user as userTable, VN_TODAY } from "@/db/schema";
import { requireUser, withErrors } from "@/lib/authz";
import { updateName } from "@/lib/groups";
import { countUnread } from "@/lib/messages";
import { getNudgesForMeToday } from "@/lib/nudges";
import { getUserGroups } from "@/lib/queries";
import { avatarKey } from "@/lib/storage";
import { getUserStreakInfo } from "@/lib/streak";

/** Thông tin cho app: tôi, các nhóm, streak, hôm nay đã học chưa, ai đã chọc tôi. */
export const GET = withErrors(async () => {
  const me = await requireUser();
  const [groups, streak, today, unreadMessages, [profile]] = await Promise.all([
    getUserGroups(me.id),
    getUserStreakInfo(me.id),
    db.$count(checkins, and(eq(checkins.userId, me.id), eq(checkins.studyDate, VN_TODAY))),
    countUnread(me.id),
    db.select({ avatarPath: userTable.avatarPath }).from(userTable).where(eq(userTable.id, me.id)),
  ]);
  const checkedToday = today > 0;
  // Đã học rồi thì lời nhắc không còn ý nghĩa
  const nudges = checkedToday ? [] : await getNudgesForMeToday(me.id);
  return Response.json(
    {
      user: { id: me.id, name: me.name, email: me.email, avatar: avatarKey(profile?.avatarPath) },
      groups,
      streak: streak.streak,
      freezeUsedThisWeek: streak.freezeUsedThisWeek,
      checkedToday,
      nudges,
      unreadMessages,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
});

export const PATCH = withErrors(async (req: Request) => {
  const me = await requireUser();
  const body = (await req.json().catch(() => ({}))) as { name?: string };
  const name = await updateName(me.id, String(body.name ?? ""));
  return Response.json({ name });
});
