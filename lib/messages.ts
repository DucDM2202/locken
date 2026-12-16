/**
 * Tin nhắn riêng giữa hai người chung nhóm. Chỉ người gửi và người nhận đọc được;
 * sự kiện realtime chỉ đi qua kênh riêng của người nhận.
 */
import { and, desc, eq, isNull, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { checkins, messages, user } from "@/db/schema";
import { canViewCheckin, HttpError, isUuid, sharesGroup } from "@/lib/authz";
import { bus, userChannel } from "@/lib/events";
import { avatarKey } from "@/lib/storage";

export const MAX_MESSAGE = 500;

export type MessageItem = { id: string; fromMe: boolean; body: string; checkinId: string | null; createdAt: string; read: boolean };

async function getUserCard(userId: string) {
  const [u] = await db.select({ id: user.id, name: user.name, avatarPath: user.avatarPath }).from(user).where(eq(user.id, userId));
  return u ? { id: u.id, name: u.name, avatar: avatarKey(u.avatarPath) } : null;
}

const pair = (a: string, b: string) =>
  or(and(eq(messages.fromUserId, a), eq(messages.toUserId, b)), and(eq(messages.fromUserId, b), eq(messages.toUserId, a)));

export async function sendMessage(me: { id: string }, toUserId: string, raw: string, checkinId?: string | null) {
  if (toUserId === me.id) throw new HttpError(400, "You can't message yourself");
  if (!(await sharesGroup(me.id, toUserId))) throw new HttpError(403, "You can only message people in your groups");
  const body = raw.trim().slice(0, MAX_MESSAGE);
  if (!body) throw new HttpError(400, "Write something first");

  let ref: string | null = null;
  if (checkinId) {
    // Chỉ trả lời riêng ảnh của chính người nhận, và ảnh mình xem được
    if (!isUuid(checkinId) || !(await canViewCheckin(me.id, checkinId))) throw new HttpError(403, "You can't reply to this photo");
    const [c] = await db.select({ userId: checkins.userId }).from(checkins).where(eq(checkins.id, checkinId));
    if (c?.userId !== toUserId) throw new HttpError(400, "This photo isn't theirs");
    ref = checkinId;
  }

  const [row] = await db
    .insert(messages)
    .values({ fromUserId: me.id, toUserId, body, checkinId: ref })
    .returning({ id: messages.id, createdAt: messages.createdAt });
  bus.emit(userChannel(toUserId), { type: "message", fromUserId: me.id, messageId: row.id });
  return {
    id: row.id,
    fromMe: true,
    body,
    checkinId: ref,
    createdAt: row.createdAt.toISOString(),
    read: false,
  } satisfies MessageItem;
}

/** Cuộc trò chuyện với một người: 100 tin gần nhất (cũ → mới). */
export async function getThread(meId: string, otherId: string) {
  const other = await getUserCard(otherId);
  if (!other) throw new HttpError(404, "User not found");
  const rows = await db
    .select()
    .from(messages)
    .where(pair(meId, otherId))
    .orderBy(desc(messages.createdAt))
    .limit(100);
  return {
    user: other,
    // Còn chung nhóm thì mới nhắn tiếp được (đọc lại tin cũ thì vẫn được)
    canReply: await sharesGroup(meId, otherId),
    messages: rows.reverse().map(
      (m): MessageItem => ({
        id: m.id,
        fromMe: m.fromUserId === meId,
        body: m.body,
        checkinId: m.checkinId,
        createdAt: m.createdAt.toISOString(),
        read: m.readAt !== null,
      }),
    ),
  };
}

export async function markThreadRead(meId: string, otherId: string) {
  await db
    .update(messages)
    .set({ readAt: sql`now()` })
    .where(and(eq(messages.fromUserId, otherId), eq(messages.toUserId, meId), isNull(messages.readAt)));
}

/** Hộp thư: mỗi người một dòng, tin mới nhất trước. */
export async function listThreads(meId: string) {
  const rows = await db.execute<{
    other: string;
    name: string;
    avatar_path: string | null;
    body: string;
    from_me: boolean;
    checkin_id: string | null;
    created_at: string;
    unread: number;
  }>(sql`
    with m as (
      select *, case when from_user_id = ${meId} then to_user_id else from_user_id end as other
      from messages
      where from_user_id = ${meId} or to_user_id = ${meId}
    ),
    last as (select distinct on (other) * from m order by other, created_at desc)
    select last.other, u.name, u.avatar_path, last.body, (last.from_user_id = ${meId}) as from_me,
           last.checkin_id, to_char(last.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as created_at,
           (select count(*)::int from messages x
             where x.from_user_id = last.other and x.to_user_id = ${meId} and x.read_at is null) as unread
    from last join "user" u on u.id = last.other
    order by last.created_at desc
    limit 100
  `);
  return rows.map((r) => ({
    user: { id: r.other, name: r.name, avatar: avatarKey(r.avatar_path) },
    last: { body: r.body, fromMe: r.from_me, checkinId: r.checkin_id, createdAt: r.created_at },
    unread: r.unread,
  }));
}

export async function countUnread(meId: string) {
  return db.$count(messages, and(eq(messages.toUserId, meId), isNull(messages.readAt)));
}
