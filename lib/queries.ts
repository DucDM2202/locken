/** Truy vấn đọc dữ liệu. Nơi gọi phải kiểm tra quyền (lib/authz.ts) trước. */
import { and, asc, desc, eq, gte, inArray, lt, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { checkins, groupMembers, groups, reactions, user, type Skill } from "@/db/schema";

export async function getUserGroups(userId: string) {
  return db
    .select({
      id: groups.id,
      name: groups.name,
      inviteCode: groups.inviteCode,
      role: groupMembers.role,
      memberCount: sql<number>`(select count(*)::int from group_members gm where gm.group_id = ${groups.id})`,
    })
    .from(groupMembers)
    .innerJoin(groups, eq(groups.id, groupMembers.groupId))
    .where(eq(groupMembers.userId, userId))
    .orderBy(asc(groupMembers.joinedAt));
}

export async function getGroupMembers(groupId: string) {
  return db
    .select({ id: user.id, name: user.name, image: user.image, role: groupMembers.role })
    .from(groupMembers)
    .innerJoin(user, eq(user.id, groupMembers.userId))
    .where(eq(groupMembers.groupId, groupId))
    .orderBy(asc(groupMembers.joinedAt));
}

export type ReactionSummary = { emoji: string; count: number; mine: boolean };

export type FeedItem = {
  id: string;
  userId: string;
  userName: string;
  studyDate: string;
  caption: string | null;
  skill: Skill;
  minutes: number | null;
  createdAt: string;
  reactions: ReactionSummary[];
};

export async function getReactionSummaries(checkinIds: string[], viewerId: string) {
  const map = new Map<string, ReactionSummary[]>();
  if (checkinIds.length === 0) return map;
  const rows = await db
    .select({
      checkinId: reactions.checkinId,
      emoji: reactions.emoji,
      count: sql<number>`count(*)::int`,
      mine: sql<boolean>`bool_or(${reactions.userId} = ${viewerId})`,
    })
    .from(reactions)
    .where(inArray(reactions.checkinId, checkinIds))
    .groupBy(reactions.checkinId, reactions.emoji);
  for (const r of rows) {
    const list = map.get(r.checkinId) ?? [];
    list.push({ emoji: r.emoji, count: r.count, mine: r.mine });
    map.set(r.checkinId, list);
  }
  return map;
}

/** Feed của nhóm: check-in của mọi thành viên, mới nhất trước, phân trang bằng cursor (createdAt|id). */
export async function getGroupFeed(
  groupId: string,
  viewerId: string,
  opts: { cursor?: string | null; limit?: number } = {},
) {
  const limit = opts.limit ?? 10;
  let cursorCond;
  if (opts.cursor) {
    const [ts, id] = opts.cursor.split("|");
    const t = new Date(ts);
    if (!Number.isNaN(t.getTime()) && id) {
      cursorCond = or(
        lt(checkins.createdAt, t),
        and(eq(checkins.createdAt, t), lt(checkins.id, id)),
      );
    }
  }
  const rows = await db
    .select({
      id: checkins.id,
      userId: checkins.userId,
      userName: user.name,
      studyDate: checkins.studyDate,
      caption: checkins.caption,
      skill: checkins.skill,
      minutes: checkins.minutes,
      createdAt: checkins.createdAt,
    })
    .from(checkins)
    .innerJoin(user, eq(user.id, checkins.userId))
    .innerJoin(
      groupMembers,
      and(eq(groupMembers.userId, checkins.userId), eq(groupMembers.groupId, groupId)),
    )
    .where(cursorCond)
    .orderBy(desc(checkins.createdAt), desc(checkins.id))
    .limit(limit + 1);

  const page = rows.slice(0, limit);
  const rx = await getReactionSummaries(
    page.map((r) => r.id),
    viewerId,
  );
  const items: FeedItem[] = page.map((r) => ({
    ...r,
    createdAt: r.createdAt.toISOString(),
    reactions: rx.get(r.id) ?? [],
  }));
  const last = page[page.length - 1];
  const nextCursor =
    rows.length > limit && last ? `${last.createdAt.toISOString()}|${last.id}` : null;
  return { items, nextCursor };
}

export async function getCheckinItem(checkinId: string, viewerId: string) {
  const [r] = await db
    .select({
      id: checkins.id,
      userId: checkins.userId,
      userName: user.name,
      studyDate: checkins.studyDate,
      caption: checkins.caption,
      skill: checkins.skill,
      minutes: checkins.minutes,
      createdAt: checkins.createdAt,
    })
    .from(checkins)
    .innerJoin(user, eq(user.id, checkins.userId))
    .where(eq(checkins.id, checkinId));
  if (!r) return null;
  const rx = await getReactionSummaries([r.id], viewerId);
  return { ...r, createdAt: r.createdAt.toISOString(), reactions: rx.get(r.id) ?? [] } as FeedItem;
}

export type CalendarCell = {
  id: string;
  caption: string | null;
  skill: Skill;
  minutes: number | null;
  createdAt: string;
};

/** Check-in của thành viên nhóm từ `fromDate` (YYYY-MM-DD) tới nay. */
export async function getGroupCheckinsSince(groupId: string, fromDate: string) {
  const rows = await db
    .select({
      id: checkins.id,
      userId: checkins.userId,
      studyDate: checkins.studyDate,
      caption: checkins.caption,
      skill: checkins.skill,
      minutes: checkins.minutes,
      createdAt: checkins.createdAt,
    })
    .from(checkins)
    .innerJoin(
      groupMembers,
      and(eq(groupMembers.userId, checkins.userId), eq(groupMembers.groupId, groupId)),
    )
    .where(gte(checkins.studyDate, fromDate))
    .orderBy(asc(checkins.createdAt));
  return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
}

export async function getVnToday() {
  const rows = await db.execute<{ today: string }>(
    sql`select to_char((now() at time zone 'Asia/Ho_Chi_Minh')::date, 'YYYY-MM-DD') as today`,
  );
  return rows[0].today;
}
