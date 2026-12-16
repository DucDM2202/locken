/** Chọc bạn chưa học hôm nay (chỉ trong app). Nơi gọi đã kiểm tra người chọc ở trong nhóm. */
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { checkins, groupMembers, groups, nudges, user, VN_TODAY } from "@/db/schema";
import { HttpError, isGroupMember } from "@/lib/authz";
import { bus, groupChannel } from "@/lib/events";

export async function sendNudge(groupId: string, from: { id: string; name: string }, toUserId: string) {
  if (toUserId === from.id) throw new HttpError(400, "You can't nudge yourself");
  if (!(await isGroupMember(toUserId, groupId))) throw new HttpError(404, "This person is not in the group");

  const studied = await db.$count(checkins, and(eq(checkins.userId, toUserId), eq(checkins.studyDate, VN_TODAY)));
  if (studied > 0) throw new HttpError(409, "They already studied today");

  const inserted = await db
    .insert(nudges)
    .values({ groupId, fromUserId: from.id, toUserId })
    .onConflictDoNothing()
    .returning({ id: nudges.id });

  // Lần đầu trong ngày mới báo realtime (bấm lại không làm phiền thêm)
  if (inserted.length > 0) {
    bus.emit(groupChannel(groupId), { type: "nudge", fromUserId: from.id, fromName: from.name, toUserId });
  }
  return { alreadySent: inserted.length === 0 };
}

/** Những lần tôi bị chọc hôm nay, ở mọi nhóm (mỗi người chọc chỉ tính một lần). */
export async function getNudgesForMeToday(userId: string) {
  const rows = await db
    .selectDistinctOn([nudges.fromUserId], {
      fromUserId: nudges.fromUserId,
      fromName: user.name,
      groupName: groups.name,
      createdAt: nudges.createdAt,
    })
    .from(nudges)
    .innerJoin(user, eq(user.id, nudges.fromUserId))
    .innerJoin(groups, eq(groups.id, nudges.groupId))
    // Người chọc phải còn chung nhóm đó với tôi
    .innerJoin(groupMembers, and(eq(groupMembers.groupId, nudges.groupId), eq(groupMembers.userId, userId)))
    .where(and(eq(nudges.toUserId, userId), eq(nudges.studyDate, VN_TODAY)))
    .orderBy(nudges.fromUserId, nudges.createdAt);
  return rows.map((r) => ({ fromUserId: r.fromUserId, fromName: r.fromName, groupName: r.groupName }));
}

/** id những người tôi đã chọc hôm nay trong nhóm này. */
export async function getMyNudgesToday(groupId: string, userId: string) {
  const rows = await db
    .select({ toUserId: nudges.toUserId })
    .from(nudges)
    .where(and(eq(nudges.groupId, groupId), eq(nudges.fromUserId, userId), eq(nudges.studyDate, VN_TODAY)));
  return rows.map((r) => r.toUserId);
}
