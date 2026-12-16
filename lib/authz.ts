/**
 * Toàn bộ kiểm tra quyền nằm ở đây. Mọi route handler và server action
 * phải gọi một hàm trong file này trước khi đọc hay ghi dữ liệu.
 */
import { and, eq, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { db } from "@/db";
import { checkins, groupMembers } from "@/db/schema";
import { auth } from "@/lib/auth";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export type SessionUser = { id: string; name: string; email: string; image?: string | null };

async function getSessionUser(): Promise<SessionUser | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user ?? null;
}

/** Ném 401 nếu chưa đăng nhập (token Bearer của app, hoặc cookie). */
export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new HttpError(401, "Not signed in");
  return user;
}

export async function isGroupMember(userId: string, groupId: string) {
  if (!isUuid(groupId)) return false;
  const rows = await db
    .select({ one: sql`1` })
    .from(groupMembers)
    .where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.userId, userId)))
    .limit(1);
  return rows.length > 0;
}

export async function assertGroupMember(userId: string, groupId: string) {
  if (!(await isGroupMember(userId, groupId))) {
    throw new HttpError(403, "You are not in this group");
  }
}

/** Hai người có chung ít nhất một nhóm không (hoặc là cùng một người). */
export async function sharesGroup(a: string, b: string) {
  if (a === b) return true;
  const rows = await db.execute<{ ok: boolean }>(sql`
    select exists (
      select 1 from ${groupMembers} x
      join ${groupMembers} y on y.group_id = x.group_id
      where x.user_id = ${a} and y.user_id = ${b}
    ) as ok
  `);
  return Boolean(rows[0]?.ok);
}

/** Xem được check-in khi người xem và người chụp có chung ít nhất một nhóm (hoặc là chính mình). */
export async function canViewCheckin(userId: string, checkinId: string) {
  if (!isUuid(checkinId)) return false;
  const rows = await db.execute<{ ok: boolean }>(sql`
    select exists (
      select 1 from ${checkins} c
      where c.id = ${checkinId}
        and (
          c.user_id = ${userId}
          or exists (
            select 1
            from ${groupMembers} mine
            join ${groupMembers} theirs on theirs.group_id = mine.group_id
            where mine.user_id = ${userId} and theirs.user_id = c.user_id
          )
        )
    ) as ok
  `);
  return Boolean(rows[0]?.ok);
}

export async function assertCanViewCheckin(userId: string, checkinId: string) {
  if (!(await canViewCheckin(userId, checkinId))) {
    // 403 cho cả trường hợp không tồn tại, để không lộ id nào có thật
    throw new HttpError(403, "You can't view this photo");
  }
}

/** Bọc route handler: chuyển HttpError thành JSON response. */
export function withErrors<A extends unknown[]>(
  handler: (...args: A) => Promise<Response>,
) {
  return async (...args: A): Promise<Response> => {
    try {
      return await handler(...args);
    } catch (e) {
      if (e instanceof HttpError) {
        return Response.json({ error: e.message }, { status: e.status });
      }
      console.error(e);
      return Response.json({ error: "Server error" }, { status: 500 });
    }
  };
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function isUuid(s: string) {
  return UUID_RE.test(s);
}
