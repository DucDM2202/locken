/**
 * Streak tính theo study_date (ngày giờ VN).
 * - Cá nhân: số ngày liên tiếp có ít nhất 1 check-in, tính ngược từ hôm nay;
 *   hôm nay chưa học thì tính từ hôm qua (streak chưa mất).
 * - Nhóm: số ngày liên tiếp mà mọi thành viên (đã vào nhóm tính đến ngày đó)
 *   đều có check-in; cũng giữ tới hôm qua nếu hôm nay chưa đủ.
 * - Streak freeze: mỗi tuần (thứ Hai → Chủ nhật) được bỏ 1 ngày mà không mất streak, với điều kiện
 *   ngày ngay trước đó có học (bỏ 2 ngày liền vẫn mất). Ngày "đóng băng" không cộng vào streak.
 *
 * SQL chỉ lấy danh sách ngày đã học; phần đếm là hàm thuần countStreak() để test riêng được.
 * `today` chỉ dùng cho test; mặc định Postgres tự tính theo Asia/Ho_Chi_Minh.
 */
import { sql } from "drizzle-orm";
import { db as defaultDb, type DB } from "@/db";
import { addDays, weekStart } from "@/lib/dates";

/** Xét tối đa 2 năm */
const MAX_DAYS = 730;

export type StreakInfo = {
  streak: number;
  /** Các ngày được freeze giữ streak (YYYY-MM-DD), mới nhất trước */
  frozen: string[];
  /** Tuần này đã dùng freeze chưa */
  freezeUsedThisWeek: boolean;
};

export function countStreak(done: (day: string) => boolean, today: string): StreakInfo {
  let day = done(today) ? today : addDays(today, -1);
  let streak = 0;
  const frozen: string[] = [];
  const usedWeeks = new Set<string>();

  for (let i = 0; i <= MAX_DAYS; i++) {
    if (done(day)) {
      streak++;
    } else {
      const week = weekStart(day);
      const prev = addDays(day, -1);
      if (usedWeeks.has(week) || !done(prev)) break;
      usedWeeks.add(week);
      frozen.push(day);
    }
    day = addDays(day, -1);
  }

  if (streak === 0) return { streak: 0, frozen: [], freezeUsedThisWeek: false };
  return { streak, frozen, freezeUsedThisWeek: usedWeeks.has(weekStart(today)) };
}

const todayExpr = (today?: string) =>
  today ? sql`${today}::date` : sql`(now() at time zone 'Asia/Ho_Chi_Minh')::date`;

async function resolveToday(db: DB, today?: string) {
  if (today) return today;
  const [r] = await db.execute<{ d: string }>(
    sql`select to_char((now() at time zone 'Asia/Ho_Chi_Minh')::date, 'YYYY-MM-DD') as d`,
  );
  return r.d;
}

/** Streak của nhiều người một lượt (vd. mọi thành viên một nhóm). */
export async function getUserStreaks(
  userIds: string[],
  opts: { today?: string; db?: DB } = {},
): Promise<Map<string, StreakInfo>> {
  const db = opts.db ?? defaultDb;
  const result = new Map<string, StreakInfo>();
  if (userIds.length === 0) return result;
  const today = await resolveToday(db, opts.today);

  const rows = await db.execute<{ user_id: string; d: string }>(sql`
    select distinct c.user_id, to_char(c.study_date, 'YYYY-MM-DD') as d
    from checkins c
    where c.user_id in ${userIds}
      and c.study_date <= ${today}::date
      and c.study_date >= ${today}::date - ${MAX_DAYS + 1}::int
  `);
  const days = new Map<string, Set<string>>();
  for (const r of rows) {
    let set = days.get(r.user_id);
    if (!set) days.set(r.user_id, (set = new Set()));
    set.add(r.d);
  }
  for (const id of userIds) {
    const set = days.get(id);
    result.set(id, set ? countStreak((d) => set.has(d), today) : { streak: 0, frozen: [], freezeUsedThisWeek: false });
  }
  return result;
}

export async function getUserStreakInfo(userId: string, opts: { today?: string; db?: DB } = {}) {
  return (await getUserStreaks([userId], opts)).get(userId)!;
}

export async function getUserStreak(userId: string, opts: { today?: string; db?: DB } = {}) {
  return (await getUserStreakInfo(userId, opts)).streak;
}

export async function getGroupStreakInfo(groupId: string, opts: { today?: string; db?: DB } = {}) {
  const db = opts.db ?? defaultDb;
  const today = await resolveToday(db, opts.today);
  // Ngày "đủ" = có ít nhất 1 thành viên (đã vào nhóm tính đến ngày đó) và ai cũng có check-in
  const rows = await db.execute<{ d: string }>(sql`
    with params as (select ${todayExpr(opts.today)} as today),
    series as (
      select (p.today - g)::date as d
      from params p, generate_series(0, ${MAX_DAYS + 1}) g
    ),
    stat as (
      select s.d,
        count(m.user_id) as required,
        count(m.user_id) filter (
          where exists (
            select 1 from checkins c where c.user_id = m.user_id and c.study_date = s.d
          )
        ) as done
      from series s
      left join group_members m
        on m.group_id = ${groupId}
       and (m.joined_at at time zone 'Asia/Ho_Chi_Minh')::date <= s.d
      group by s.d
    )
    select to_char(d, 'YYYY-MM-DD') as d from stat where required > 0 and done = required
  `);
  const full = new Set(rows.map((r) => r.d));
  return countStreak((d) => full.has(d), today);
}

export async function getGroupStreak(groupId: string, opts: { today?: string; db?: DB } = {}) {
  return (await getGroupStreakInfo(groupId, opts)).streak;
}
