/** Dữ liệu màn Lịch, dùng chung cho trang web và API của app native. Nơi gọi đã kiểm tra thành viên nhóm. */
import { addDays } from "@/lib/dates";
import { getGroupCheckinsSince, getGroupMembers, getVnToday, type CalendarCell } from "@/lib/queries";
import { getGroupStreak, getUserStreak } from "@/lib/streak";

export async function getCalendarData(groupId: string, meId: string, dayCount = 14) {
  const today = await getVnToday();
  const from = addDays(today, -(dayCount - 1));
  const days = Array.from({ length: dayCount }, (_, i) => addDays(from, i));

  const [members, rows, groupStreak, myStreak] = await Promise.all([
    getGroupMembers(groupId),
    getGroupCheckinsSince(groupId, from),
    getGroupStreak(groupId),
    getUserStreak(meId),
  ]);

  const cells: Record<string, CalendarCell[]> = {};
  for (const r of rows) {
    (cells[`${r.userId}|${r.studyDate}`] ??= []).push({
      id: r.id,
      caption: r.caption,
      skill: r.skill,
      minutes: r.minutes,
      createdAt: r.createdAt,
    });
  }
  const doneToday = new Set(rows.filter((r) => r.studyDate === today).map((r) => r.userId));
  const missing = members.filter((m) => !doneToday.has(m.id));
  // Tôi lên đầu, còn lại theo thứ tự vào nhóm
  const ordered = [...members].sort((a, b) => (a.id === meId ? -1 : b.id === meId ? 1 : 0));

  return {
    today,
    days,
    members: ordered.map((m) => ({ id: m.id, name: m.name })),
    cells,
    groupStreak,
    myStreak,
    meDone: doneToday.has(meId),
    missing: missing.map((m) => ({ id: m.id, name: m.name })),
  };
}
