/** Bình luận công khai dưới check-in. Nơi gọi đã kiểm tra người xem xem được check-in (assertCanViewCheckin). */
import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { checkins, comments, user } from "@/db/schema";
import { HttpError } from "@/lib/authz";
import { publishToUserGroups } from "@/lib/events";
import { visibleAuthor } from "@/lib/queries";
import { avatarKey } from "@/lib/storage";

export const MAX_COMMENT = 200;

export type CommentItem = {
  id: string;
  userId: string;
  userName: string;
  userAvatar: string | null;
  body: string;
  createdAt: string;
  /** Người xem xoá được (người viết hoặc chủ ảnh) */
  canDelete: boolean;
};

/** Chỉ bình luận của người chung nhóm với người xem (hoặc của chính họ). */
export async function listComments(checkinId: string, viewerId: string): Promise<CommentItem[]> {
  const [owner] = await db.select({ userId: checkins.userId }).from(checkins).where(eq(checkins.id, checkinId));
  const rows = await db
    .select({
      id: comments.id,
      userId: comments.userId,
      userName: user.name,
      avatarPath: user.avatarPath,
      body: comments.body,
      createdAt: comments.createdAt,
    })
    .from(comments)
    .innerJoin(user, eq(user.id, comments.userId))
    .where(and(eq(comments.checkinId, checkinId), visibleAuthor(viewerId, sql`${comments.userId}`)))
    .orderBy(asc(comments.createdAt))
    .limit(300);
  return rows.map(({ avatarPath, ...r }) => ({
    ...r,
    userAvatar: avatarKey(avatarPath),
    createdAt: r.createdAt.toISOString(),
    canDelete: r.userId === viewerId || owner?.userId === viewerId,
  }));
}

export async function addComment(checkinId: string, me: { id: string }, raw: string) {
  const body = raw.trim().replace(/\s+\n/g, "\n").slice(0, MAX_COMMENT);
  if (!body) throw new HttpError(400, "Write something first");
  const [owner] = await db.select({ userId: checkins.userId }).from(checkins).where(eq(checkins.id, checkinId));
  if (!owner) throw new HttpError(404, "Check-in not found");
  const [row] = await db.insert(comments).values({ checkinId, userId: me.id, body }).returning({ id: comments.id });
  // Báo cho mọi nhóm của chủ ảnh (nơi ảnh hiện trên feed)
  await publishToUserGroups(owner.userId, { type: "comment", checkinId });
  return row.id;
}

/** Người viết hoặc chủ ảnh xoá được. */
export async function deleteComment(commentId: string, meId: string) {
  const [c] = await db
    .select({ id: comments.id, userId: comments.userId, checkinId: comments.checkinId, ownerId: checkins.userId })
    .from(comments)
    .innerJoin(checkins, eq(checkins.id, comments.checkinId))
    .where(eq(comments.id, commentId));
  if (!c || (c.userId !== meId && c.ownerId !== meId)) throw new HttpError(403, "You can't delete this comment");
  await db.delete(comments).where(eq(comments.id, commentId));
  await publishToUserGroups(c.ownerId, { type: "comment", checkinId: c.checkinId });
}
