/**
 * Realtime trong một process: EventEmitter + SSE.
 * Chạy nhiều instance thì đổi sang Postgres LISTEN/NOTIFY.
 */
import { EventEmitter } from "node:events";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { groupMembers } from "@/db/schema";

export type AppEvent =
  | { type: "checkin"; checkinId: string; userId: string }
  | { type: "reaction"; checkinId: string };

const g = globalThis as unknown as { __bus?: EventEmitter };
export const bus = (g.__bus ??= new EventEmitter());
bus.setMaxListeners(0);

export const groupChannel = (groupId: string) => `group:${groupId}`;

/** Phát sự kiện tới mọi nhóm mà userId đang ở. */
export async function publishToUserGroups(userId: string, event: AppEvent) {
  const rows = await db
    .select({ groupId: groupMembers.groupId })
    .from(groupMembers)
    .where(eq(groupMembers.userId, userId));
  for (const r of rows) bus.emit(groupChannel(r.groupId), event);
}
