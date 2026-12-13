import { CalendarGrid } from "@/components/calendar/calendar-grid";
import { GroupPicker } from "@/components/group-picker";
import { requirePageUser } from "@/lib/authz";
import { pickGroup } from "@/lib/current-group";
import { addDays } from "@/lib/dates";
import {
  getGroupCheckinsSince,
  getGroupMembers,
  getUserGroups,
  getVnToday,
  type CalendarCell,
} from "@/lib/queries";
import { getGroupStreak, getUserStreak } from "@/lib/streak";

const DAYS = 14;

export default async function CalendarPage({ searchParams }: PageProps<"/calendar">) {
  const me = await requirePageUser("/calendar");
  const groups = await getUserGroups(me.id);
  const group = await pickGroup(groups, (await searchParams).g);
  if (!group) return null;

  const today = await getVnToday();
  const from = addDays(today, -(DAYS - 1));
  const days = Array.from({ length: DAYS }, (_, i) => addDays(from, i));

  const [members, rows, groupStreak, myStreak] = await Promise.all([
    getGroupMembers(group.id),
    getGroupCheckinsSince(group.id, from),
    getGroupStreak(group.id),
    getUserStreak(me.id),
  ]);

  const cells: Record<string, CalendarCell[]> = {};
  for (const r of rows) {
    const key = `${r.userId}|${r.studyDate}`;
    (cells[key] ??= []).push({
      id: r.id,
      caption: r.caption,
      skill: r.skill,
      minutes: r.minutes,
      createdAt: r.createdAt,
    });
  }
  const doneToday = new Set(rows.filter((r) => r.studyDate === today).map((r) => r.userId));
  const missing = members.filter((m) => !doneToday.has(m.id));
  const meDone = doneToday.has(me.id);

  // Tôi lên hàng đầu, còn lại theo thứ tự vào nhóm
  const ordered = [...members].sort((a, b) => (a.id === me.id ? -1 : b.id === me.id ? 1 : 0));

  return (
    <main className="mx-auto w-full max-w-md">
      <header className="pt-safe sticky top-0 z-30 bg-background/90 backdrop-blur-lg">
        <div className="flex h-14 items-center px-4">
          <GroupPicker groups={groups} currentId={group.id} />
        </div>
      </header>

      <div className="space-y-4 px-3 pb-6">
        <div className="grid grid-cols-2 gap-3">
          <Stat label="Streak nhóm" value={groupStreak} hint="ngày cả nhóm cùng học" />
          <Stat label="Streak của tôi" value={myStreak} hint={meDone ? "hôm nay đã học ✓" : "hôm nay chưa học"} />
        </div>

        <div
          className={
            missing.length === 0
              ? "rounded-2xl bg-emerald-500/15 px-4 py-3 text-sm text-emerald-300"
              : "rounded-2xl bg-secondary px-4 py-3 text-sm"
          }
        >
          {missing.length === 0 ? (
            "🎉 Hôm nay cả nhóm đã học hết rồi!"
          ) : (
            <>
              Hôm nay còn <b>{missing.length}</b> người chưa học
              {missing.length <= 4 && (
                <span className="text-muted-foreground">: {missing.map((m) => (m.id === me.id ? "bạn" : m.name)).join(", ")}</span>
              )}
            </>
          )}
        </div>

        <CalendarGrid
          groupId={group.id}
          members={ordered.map((m) => ({ id: m.id, name: m.id === me.id ? `${m.name} (tôi)` : m.name }))}
          days={days}
          today={today}
          cells={cells}
        />
      </div>
    </main>
  );
}

function Stat({ label, value, hint }: { label: string; value: number; hint: string }) {
  return (
    <div className="rounded-2xl bg-card p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-3xl font-bold">
        🔥 {value}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}
