"use client";

import { X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/avatar";
import { Photo, SkillBadge } from "@/components/feed/feed-card";
import { useGroupEvents } from "@/components/feed/use-group-events";
import { relativeTime, weekdayLabel } from "@/lib/dates";
import type { CalendarCell } from "@/lib/queries";
import { cn } from "@/lib/utils";

type Member = { id: string; name: string };

export function CalendarGrid({
  groupId,
  members,
  days,
  today,
  cells,
}: {
  groupId: string;
  members: Member[];
  days: string[];
  today: string;
  /** key `${userId}|${date}` → check-in trong ngày, cũ trước */
  cells: Record<string, CalendarCell[]>;
}) {
  const router = useRouter();
  const scroller = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<{ member: Member; date: string; list: CalendarCell[] } | null>(null);

  useEffect(() => {
    // Hôm nay ở bên phải: cuộn sẵn tới cuối
    scroller.current?.scrollTo({ left: scroller.current.scrollWidth });
  }, []);

  useGroupEvents(groupId, {
    onCheckin: () => router.refresh(),
    onReconnect: () => router.refresh(),
  });

  return (
    <>
      <div ref={scroller} className="no-scrollbar overflow-x-auto">
        <table className="border-separate border-spacing-1">
          <thead>
            <tr>
              <th className="sticky left-0 z-10 bg-background" />
              {days.map((d) => (
                <th
                  key={d}
                  className={cn(
                    "w-11 min-w-11 text-center text-[10px] font-normal leading-tight",
                    d === today ? "text-primary" : "text-muted-foreground",
                  )}
                >
                  {weekdayLabel(d)}
                  <br />
                  <span className="text-xs font-semibold">{Number(d.slice(8))}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {members.map((m) => (
              <tr key={m.id}>
                <th className="sticky left-0 z-10 bg-background pr-1 text-left">
                  <div className="flex w-16 flex-col items-center gap-0.5">
                    <Avatar name={m.name} id={m.id} className="size-8 text-xs" />
                    <span className="w-full truncate text-center text-[10px] font-normal text-muted-foreground">
                      {m.name}
                    </span>
                  </div>
                </th>
                {days.map((d) => {
                  const list = cells[`${m.id}|${d}`];
                  const last = list?.[list.length - 1];
                  return (
                    <td key={d} className="p-0">
                      {last ? (
                        <button
                          onClick={() => setOpen({ member: m, date: d, list })}
                          className="relative block size-11 overflow-hidden rounded-lg active:scale-95"
                          aria-label={`${m.name} ngày ${d}`}
                        >
                          <Photo id={last.id} alt="" size="thumb" className="size-11" />
                          {list.length > 1 && (
                            <span className="absolute right-0.5 bottom-0.5 rounded-full bg-black/70 px-1 text-[9px] font-semibold text-white">
                              {list.length}
                            </span>
                          )}
                        </button>
                      ) : (
                        <div
                          className={cn(
                            "size-11 rounded-lg",
                            d === today ? "border border-dashed border-white/15" : "bg-neutral-800/70",
                          )}
                        />
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {open && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-black/90 backdrop-blur"
          onClick={() => setOpen(null)}
          role="dialog"
          aria-modal
        >
          <div className="pt-safe mx-auto flex w-full max-w-md items-center gap-2 px-4 py-3">
            <Avatar name={open.member.name} id={open.member.id} />
            <div className="flex-1">
              <p className="text-sm font-semibold">{open.member.name}</p>
              <p className="text-xs text-muted-foreground">
                {weekdayLabel(open.date)}, {open.date.split("-").reverse().join("/")}
              </p>
            </div>
            <button className="p-2" aria-label="Đóng">
              <X />
            </button>
          </div>
          <div className="pb-safe mx-auto w-full max-w-md flex-1 space-y-6 overflow-y-auto px-3 pb-6" onClick={(e) => e.stopPropagation()}>
            {[...open.list].reverse().map((c) => (
              <div key={c.id} className="space-y-2">
                <div className="relative">
                  <Photo id={c.id} alt={c.caption ?? ""} className="aspect-square w-full rounded-[1.75rem]" />
                  {c.caption && (
                    <div className="absolute inset-x-0 bottom-0 flex justify-center p-4">
                      <span className="rounded-full bg-black/55 px-4 py-2 text-sm text-white">{c.caption}</span>
                    </div>
                  )}
                </div>
                <div className="flex items-center justify-between px-1">
                  <SkillBadge skill={c.skill} minutes={c.minutes} />
                  <span className="text-xs text-muted-foreground">{relativeTime(c.createdAt)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
