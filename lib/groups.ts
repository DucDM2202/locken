/** Thao tác ghi về nhóm, dùng chung cho server action (web) và API REST (app native). Nơi gọi đã requireUser. */
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { groupMembers, groups, user } from "@/db/schema";
import { HttpError } from "@/lib/authz";
import { generateInviteCode, normalizeInviteCode } from "@/lib/invite";

export const MAX_MEMBERS = 10;

export async function createGroup(userId: string, rawName: string) {
  const name = rawName.trim().slice(0, 50);
  if (!name) throw new HttpError(400, "Enter a group name");
  return db.transaction(async (tx) => {
    for (let i = 0; i < 5; i++) {
      const [g] = await tx
        .insert(groups)
        .values({ name, inviteCode: generateInviteCode(), createdBy: userId })
        .onConflictDoNothing({ target: groups.inviteCode })
        .returning({ id: groups.id, name: groups.name, inviteCode: groups.inviteCode });
      if (g) {
        await tx.insert(groupMembers).values({ groupId: g.id, userId, role: "owner" });
        return g;
      }
    }
    throw new Error("Không sinh được mã mời");
  });
}

export async function joinGroupByCode(userId: string, rawCode: string) {
  const code = normalizeInviteCode(rawCode);
  if (code.length < 4) throw new HttpError(400, "Invalid invite code");
  const [g] = await db.select({ id: groups.id, name: groups.name }).from(groups).where(eq(groups.inviteCode, code));
  if (!g) throw new HttpError(404, "No group found with this code");
  const count = await db.$count(groupMembers, eq(groupMembers.groupId, g.id));
  const already = await db.$count(groupMembers, and(eq(groupMembers.groupId, g.id), eq(groupMembers.userId, userId)));
  if (!already && count >= MAX_MEMBERS) throw new HttpError(409, `This group is full (${MAX_MEMBERS} people)`);
  await db.insert(groupMembers).values({ groupId: g.id, userId }).onConflictDoNothing();
  return g;
}

export async function leaveGroup(userId: string, groupId: string) {
  await db.delete(groupMembers).where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.userId, userId)));
}

export async function updateName(userId: string, rawName: string) {
  const name = rawName.trim().slice(0, 30);
  if (!name) throw new HttpError(400, "Enter a display name");
  await db.update(user).set({ name, updatedAt: new Date() }).where(eq(user.id, userId));
  return name;
}
