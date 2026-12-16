import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db";
import { checkins, groupMembers, groups, user } from "@/db/schema";
import { addDays } from "@/lib/dates";
import { addDays as add, weekStart } from "@/lib/dates";
import { countStreak, getGroupStreak, getUserStreak, getUserStreakInfo } from "@/lib/streak";

const TODAY = "2026-12-13";
const d = (n: number) => addDays(TODAY, -n);

async function makeUser(name: string) {
  const id = `u_${randomUUID().slice(0, 8)}`;
  await db.insert(user).values({ id, name, email: `${id}@test.local` });
  return id;
}

async function checkin(userId: string, studyDate: string) {
  await db.insert(checkins).values({
    userId,
    studyDate,
    photoPath: "x.jpg",
    thumbPath: "x.webp",
    skill: "vocab",
  });
}

/** Tạo nhóm, mỗi người vào nhóm từ ngày (giờ VN) cho trước */
async function makeGroup(members: { id: string; joined: string }[]) {
  const [g] = await db
    .insert(groups)
    .values({ name: "test", inviteCode: randomUUID().slice(0, 8) })
    .returning();
  for (const m of members) {
    await db.insert(groupMembers).values({
      groupId: g.id,
      userId: m.id,
      joinedAt: new Date(`${m.joined}T08:00:00+07:00`),
    });
  }
  return g.id;
}

beforeEach(async () => {
  await db.execute(sql`truncate reactions, checkins, group_members, groups, "user" cascade`);
});

afterAll(async () => {
  await db.$client.end();
});

describe("streak cá nhân", () => {
  it("đếm các ngày liên tiếp tới hôm nay, dừng ở 2 ngày bỏ liền", async () => {
    const a = await makeUser("A");
    for (const n of [0, 1, 2, 5, 6]) await checkin(a, d(n));
    expect(await getUserStreak(a, { today: TODAY })).toBe(3);
  });

  it("freeze: bỏ 1 ngày trong tuần vẫn giữ streak, ngày bỏ không được cộng", async () => {
    const a = await makeUser("A");
    // TODAY = CN 13/12; d3 = thứ Năm 10/12 bị bỏ, cùng tuần (thứ Hai 7/12)
    for (const n of [0, 1, 2, 4, 5]) await checkin(a, d(n));
    const info = await getUserStreakInfo(a, { today: TODAY });
    expect(info.streak).toBe(5);
    expect(info.frozen).toEqual([d(3)]);
    expect(info.freezeUsedThisWeek).toBe(true);
  });

  it("hôm nay chưa học thì vẫn giữ streak tới hôm qua", async () => {
    const a = await makeUser("A");
    for (const n of [1, 2, 3]) await checkin(a, d(n));
    expect(await getUserStreak(a, { today: TODAY })).toBe(3);
  });

  it("bỏ hôm qua (hôm nay chưa học): freeze giữ streak", async () => {
    const a = await makeUser("A");
    for (const n of [2, 3, 4]) await checkin(a, d(n));
    expect(await getUserStreak(a, { today: TODAY })).toBe(3);
  });

  it("bỏ cả hôm qua lẫn hôm kia thì streak về 0", async () => {
    const a = await makeUser("A");
    for (const n of [3, 4, 5]) await checkin(a, d(n));
    expect(await getUserStreak(a, { today: TODAY })).toBe(0);
  });

  it("nhiều check-in một ngày chỉ tính một ngày", async () => {
    const a = await makeUser("A");
    await checkin(a, d(0));
    await checkin(a, d(0));
    await checkin(a, d(1));
    expect(await getUserStreak(a, { today: TODAY })).toBe(2);
  });

  it("chưa học lần nào là 0", async () => {
    const a = await makeUser("A");
    expect(await getUserStreak(a, { today: TODAY })).toBe(0);
  });

  it("không tính check-in của người khác", async () => {
    const a = await makeUser("A");
    const b = await makeUser("B");
    await checkin(b, d(0));
    await checkin(a, d(1));
    expect(await getUserStreak(a, { today: TODAY })).toBe(1);
  });
});

describe("streak nhóm", () => {
  it("chỉ tính ngày mà mọi thành viên đều học", async () => {
    const a = await makeUser("A");
    const b = await makeUser("B");
    const g = await makeGroup([
      { id: a, joined: d(30) },
      { id: b, joined: d(30) },
    ]);
    for (const n of [0, 1, 2, 3]) await checkin(a, d(n));
    for (const n of [0, 1, 3]) await checkin(b, d(n)); // B bỏ d(2): freeze của nhóm giữ streak
    expect(await getGroupStreak(g, { today: TODAY })).toBe(3);
    // d(4) không ai học đủ → dừng; thêm một ngày bỏ nữa trong tuần thì không freeze được
    await checkin(a, d(4));
    await checkin(a, d(5));
    await checkin(b, d(5));
    expect(await getGroupStreak(g, { today: TODAY })).toBe(3);
  });

  it("hôm nay một người chưa học thì vẫn giữ streak tới hôm qua", async () => {
    const a = await makeUser("A");
    const b = await makeUser("B");
    const g = await makeGroup([
      { id: a, joined: d(30) },
      { id: b, joined: d(30) },
    ]);
    for (const n of [0, 1, 2]) await checkin(a, d(n));
    for (const n of [1, 2]) await checkin(b, d(n));
    expect(await getGroupStreak(g, { today: TODAY })).toBe(2);
    await checkin(b, d(0));
    expect(await getGroupStreak(g, { today: TODAY })).toBe(3);
  });

  it("người mới vào nhóm không làm mất streak của những ngày trước khi họ vào", async () => {
    const a = await makeUser("A");
    const b = await makeUser("B");
    const g = await makeGroup([
      { id: a, joined: d(30) },
      { id: b, joined: d(1) },
    ]);
    for (const n of [0, 1, 2, 3]) await checkin(a, d(n));
    await checkin(b, d(1));
    // hôm nay B chưa học → tính tới hôm qua: d1 (A+B), d2, d3 (chỉ cần A) = 3
    expect(await getGroupStreak(g, { today: TODAY })).toBe(3);
  });

  it("nhóm không ai học là 0", async () => {
    const a = await makeUser("A");
    const g = await makeGroup([{ id: a, joined: d(5) }]);
    expect(await getGroupStreak(g, { today: TODAY })).toBe(0);
  });
});

describe("countStreak (freeze mỗi tuần)", () => {
  const T = "2026-12-16"; // thứ Tư
  const from = (days: number[]) => {
    const set = new Set(days.map((n) => add(T, -n)));
    return (x: string) => set.has(x);
  };

  it("tuần tính từ thứ Hai", () => {
    expect(weekStart("2026-12-13")).toBe("2026-12-07"); // CN thuộc tuần trước
    expect(weekStart("2026-12-14")).toBe("2026-12-14");
    expect(weekStart("2026-12-16")).toBe("2026-12-14");
  });

  it("mỗi tuần chỉ freeze một lần", () => {
    // Bỏ thứ Ba 15/12 và thứ Sáu 11/12 (khác tuần) → cả hai được giữ
    expect(countStreak(from([0, 2, 3, 4, 6, 7, 8]), T).streak).toBe(7);
    // Bỏ thứ Ba 15/12 và thứ Hai 14/12 hôm trước → 2 ngày liền, không giữ được
    expect(countStreak(from([0, 3, 4]), T).streak).toBe(1);
    // Hai ngày bỏ lẻ cùng tuần 7–13/12: thứ Bảy 12 được giữ, tới thứ Năm 10 thì tuần đã hết freeze
    const r = countStreak(from([0, 1, 2, 3, 5, 7, 8]), T);
    expect(r.streak).toBe(5);
    expect(r.frozen).toEqual(["2026-12-12"]);
  });

  it("không học ngày nào thì không có freeze", () => {
    expect(countStreak(() => false, T)).toEqual({ streak: 0, frozen: [], freezeUsedThisWeek: false });
  });
});

describe("ngày học theo giờ Việt Nam", () => {
  const vnDate = async (ts: string, serverTz: string) => {
    return db.transaction(async (tx) => {
      await tx.execute(sql.raw(`set local timezone = '${serverTz}'`));
      const [r] = await tx.execute<{ d: string }>(
        sql`select to_char((${ts}::timestamptz at time zone 'Asia/Ho_Chi_Minh')::date, 'YYYY-MM-DD') as d`,
      );
      return r.d;
    });
  };

  it("23:58 giờ VN tính cho hôm đó, 00:01 tính cho ngày mới (server để UTC)", async () => {
    expect(await vnDate("2026-12-13T16:58:00Z", "UTC")).toBe("2026-12-13"); // 23:58 VN
    expect(await vnDate("2026-12-13T17:01:00Z", "UTC")).toBe("2026-12-14"); // 00:01 VN
  });

  it("không phụ thuộc múi giờ của server", async () => {
    expect(await vnDate("2026-12-13T16:58:00Z", "America/New_York")).toBe("2026-12-13");
    expect(await vnDate("2026-12-13T17:01:00Z", "Europe/London")).toBe("2026-12-14");
  });

  it("study_date mặc định của bảng checkins dùng đúng biểu thức giờ VN", async () => {
    const [col] = await db.execute<{ def: string }>(sql`
      select column_default as def from information_schema.columns
      where table_name = 'checkins' and column_name = 'study_date'
    `);
    expect(col.def).toContain("Asia/Ho_Chi_Minh");

    const a = await makeUser("A");
    const [row] = await db
      .insert(checkins)
      .values({ userId: a, photoPath: "x", thumbPath: "y", skill: "reading" })
      .returning({ studyDate: checkins.studyDate });
    const [now] = await db.execute<{ d: string }>(
      sql`select to_char((now() at time zone 'Asia/Ho_Chi_Minh')::date, 'YYYY-MM-DD') as d`,
    );
    expect(row.studyDate).toBe(now.d);
  });
});
