/** Dữ liệu màn Lịch cho app. Nơi gọi đã kiểm tra thành viên nhóm. */
import { addDays, weekStart } from "@/lib/dates";
import { getMyNudgesToday } from "@/lib/nudges";
import { getGroupCheckinsSince, getGroupMembers, getVnToday, type CalendarCell } from "@/lib/queries";
import { getGroupStreakInfo, getUserStreaks } from "@/lib/streak";

export async function getCalendarData(groupId: string, meId: string, dayCount = 14) {
  const today = await getVnToday();
  const from = addDays(today, -(dayCount - 1));
  const days = Array.from({ length: dayCount }, (_, i) => addDays(from, i));
  const monday = weekStart(today);

  const [members, rows, group, nudgedByMe] = await Promise.all([
    getGroupMembers(groupId),
    getGroupCheckinsSince(groupId, from < monday ? from : monday),
    getGroupStreakInfo(groupId, { today }),
    getMyNudgesToday(groupId, meId),
  ]);
  const streaks = await getUserStreaks(
    members.map((m) => m.id),
    { today },
  );

  const cells: Record<string, CalendarCell[]> = {};
  for (const r of rows) {
    if (r.studyDate < from) continue;
    (cells[`${r.userId}|${r.studyDate}`] ??= []).push({
      id: r.id,
      caption: r.caption,
      skill: r.skill,
      minutes: r.minutes,
      voiceSeconds: r.voiceSeconds,
      videoSeconds: r.videoSeconds,
      createdAt: r.createdAt,
    });
  }
  const doneToday = new Set(rows.filter((r) => r.studyDate === today).map((r) => r.userId));
  const nudged = new Set(nudgedByMe);

  // Tổng kết tuần này (từ thứ Hai): số ngày học, số phút, số check-in
  const week = new Map<string, { days: Set<string>; minutes: number; checkins: number }>();
  for (const r of rows) {
    if (r.studyDate < monday) continue;
    let w = week.get(r.userId);
    if (!w) week.set(r.userId, (w = { days: new Set(), minutes: 0, checkins: 0 }));
    w.days.add(r.studyDate);
    w.minutes += r.minutes ?? 0;
    w.checkins++;
  }

  // Tôi lên đầu, còn lại theo thứ tự vào nhóm
  const ordered = [...members].sort((a, b) => (a.id === meId ? -1 : b.id === meId ? 1 : 0));
  const me = streaks.get(meId);

  return {
    today,
    days,
    members: ordered.map((m) => {
      const s = streaks.get(m.id);
      return {
        id: m.id,
        name: m.name,
        avatar: m.avatar,
        streak: s?.streak ?? 0,
        doneToday: doneToday.has(m.id),
        nudgedByMe: nudged.has(m.id),
        // Ngày được freeze giữ streak, trong khoảng đang hiện trên lưới
        frozen: (s?.frozen ?? []).filter((d) => d >= from),
      };
    }),
    cells,
    groupStreak: group.streak,
    groupFrozen: group.frozen.filter((d) => d >= from),
    myStreak: me?.streak ?? 0,
    myFreezeUsedThisWeek: me?.freezeUsedThisWeek ?? false,
    meDone: doneToday.has(meId),
    missing: ordered.filter((m) => !doneToday.has(m.id)).map((m) => ({ id: m.id, name: m.name })),
    week: {
      start: monday,
      members: ordered
        .map((m) => {
          const w = week.get(m.id);
          return { id: m.id, name: m.name, days: w?.days.size ?? 0, minutes: w?.minutes ?? 0, checkins: w?.checkins ?? 0 };
        })
        .sort((a, b) => b.days - a.days || b.minutes - a.minutes),
    },
  };
}
