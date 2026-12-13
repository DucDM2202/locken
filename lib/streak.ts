/**
 * Streak tính theo study_date (ngày giờ VN).
 * - Cá nhân: số ngày liên tiếp có ít nhất 1 check-in, tính ngược từ hôm nay;
 *   hôm nay chưa học thì tính từ hôm qua (streak chưa mất).
 * - Nhóm: số ngày liên tiếp mà mọi thành viên (đã vào nhóm tính đến ngày đó)
 *   đều có check-in; cũng giữ tới hôm qua nếu hôm nay chưa đủ.
 *
 * `today` chỉ dùng cho test; mặc định Postgres tự tính theo Asia/Ho_Chi_Minh.
 */
import { sql } from "drizzle-orm";
import { db as defaultDb, type DB } from "@/db";

const todayExpr = (today?: string) =>
  today ? sql`${today}::date` : sql`(now() at time zone 'Asia/Ho_Chi_Minh')::date`;

export async function getUserStreak(userId: string, opts: { today?: string; db?: DB } = {}) {
  const db = opts.db ?? defaultDb;
  const rows = await db.execute<{ streak: number }>(sql`
    with params as (select ${todayExpr(opts.today)} as today),
    days as (
      select distinct c.study_date as d
      from checkins c, params p
      where c.user_id = ${userId} and c.study_date <= p.today
    ),
    anchor as (
      select case when exists (select 1 from days, params where d = params.today)
             then params.today else params.today - 1 end as a
      from params
    ),
    ranked as (
      select (anchor.a - d) as gap, row_number() over (order by d desc) - 1 as rn
      from days, anchor
      where d <= anchor.a
    )
    select count(*)::int as streak from ranked where gap = rn
  `);
  return rows[0]?.streak ?? 0;
}

export async function getGroupStreak(groupId: string, opts: { today?: string; db?: DB } = {}) {
  const db = opts.db ?? defaultDb;
  const rows = await db.execute<{ streak: number }>(sql`
    with params as (select ${todayExpr(opts.today)} as today),
    series as (
      select (p.today - g)::date as d, g
      from params p, generate_series(0, 730) g
    ),
    stat as (
      select s.g,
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
      group by s.g
    ),
    flags as (select g, (required > 0 and done = required) as is_full from stat),
    start as (select case when (select is_full from flags where g = 0) then 0 else 1 end as s)
    select (coalesce(
              (select min(g) from flags, start where g >= start.s and not is_full),
              731
            ) - (select s from start))::int as streak
  `);
  return Math.max(0, rows[0]?.streak ?? 0);
}
