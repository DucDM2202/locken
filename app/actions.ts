"use server";

import { and, eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { groupMembers, groups, user } from "@/db/schema";
import { HttpError, requireUser } from "@/lib/authz";
import { generateInviteCode, normalizeInviteCode } from "@/lib/invite";

export type ActionState = { error?: string; ok?: boolean } | undefined;

function fail(e: unknown): ActionState {
  if (e instanceof HttpError) return { error: e.message };
  console.error(e);
  return { error: "Có lỗi xảy ra, thử lại nhé" };
}

async function rememberGroup(groupId: string) {
  (await cookies()).set("g", groupId, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
}

export async function createGroupAction(_: ActionState, form: FormData): Promise<ActionState> {
  let groupId: string;
  try {
    const me = await requireUser();
    const name = String(form.get("name") ?? "").trim().slice(0, 50);
    if (!name) return { error: "Nhập tên nhóm" };

    groupId = await db.transaction(async (tx) => {
      for (let i = 0; i < 5; i++) {
        const code = generateInviteCode();
        const [g] = await tx
          .insert(groups)
          .values({ name, inviteCode: code, createdBy: me.id })
          .onConflictDoNothing({ target: groups.inviteCode })
          .returning({ id: groups.id });
        if (g) {
          await tx.insert(groupMembers).values({ groupId: g.id, userId: me.id, role: "owner" });
          return g.id;
        }
      }
      throw new Error("Không sinh được mã mời");
    });
    await rememberGroup(groupId);
  } catch (e) {
    return fail(e);
  }
  redirect(`/groups/${groupId}/invite`);
}

export async function joinGroupAction(_: ActionState, form: FormData): Promise<ActionState> {
  let groupId: string;
  try {
    const me = await requireUser();
    const code = normalizeInviteCode(String(form.get("code") ?? ""));
    if (code.length < 4) return { error: "Mã mời không hợp lệ" };
    const [g] = await db.select({ id: groups.id }).from(groups).where(eq(groups.inviteCode, code));
    if (!g) return { error: "Không tìm thấy nhóm với mã này" };

    const count = await db.$count(groupMembers, eq(groupMembers.groupId, g.id));
    if (count >= 10) return { error: "Nhóm đã đủ 10 người" };

    await db.insert(groupMembers).values({ groupId: g.id, userId: me.id }).onConflictDoNothing();
    groupId = g.id;
    await rememberGroup(groupId);
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/", "layout");
  redirect(`/feed?g=${groupId}`);
}

export async function updateProfileAction(_: ActionState, form: FormData): Promise<ActionState> {
  try {
    const me = await requireUser();
    const name = String(form.get("name") ?? "").trim().slice(0, 30);
    if (!name) return { error: "Nhập tên hiển thị" };
    await db.update(user).set({ name, updatedAt: new Date() }).where(eq(user.id, me.id));
  } catch (e) {
    return fail(e);
  }
  const next = String(form.get("next") ?? "");
  if (next.startsWith("/") && !next.startsWith("//")) redirect(next);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function leaveGroupAction(groupId: string): Promise<ActionState> {
  try {
    const me = await requireUser();
    await db
      .delete(groupMembers)
      .where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.userId, me.id)));
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/", "layout");
  return { ok: true };
}
