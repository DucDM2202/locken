"use client";

import { MoreHorizontal } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Avatar } from "@/components/avatar";
import { relativeTime } from "@/lib/dates";
import type { FeedItem, ReactionSummary } from "@/lib/queries";
import { REACTION_EMOJIS, SKILL_LABELS } from "@/lib/skills";
import { cn } from "@/lib/utils";

export function Photo({ id, alt, size = "full", className }: { id: string; alt: string; size?: "full" | "thumb"; className?: string }) {
  const [state, setState] = useState<"loading" | "ok" | "error">("loading");
  return (
    <div className={cn("relative overflow-hidden bg-neutral-900", className)}>
      {state === "loading" && <div className="absolute inset-0 animate-pulse bg-neutral-800" />}
      {state === "error" ? (
        <div className="absolute inset-0 flex items-center justify-center text-xs text-muted-foreground">
          Không tải được ảnh
        </div>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`/api/photos/${id}?size=${size}`}
          alt={alt}
          loading="lazy"
          decoding="async"
          onLoad={() => setState("ok")}
          onError={() => setState("error")}
          className={cn("size-full object-cover transition-opacity", state === "ok" ? "opacity-100" : "opacity-0")}
        />
      )}
    </div>
  );
}

export function SkillBadge({ skill, minutes }: { skill: FeedItem["skill"]; minutes: number | null }) {
  const s = SKILL_LABELS[skill];
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-xs font-medium">
      {s.emoji} {s.label}
      {minutes ? <span className="text-muted-foreground">· {minutes >= 60 ? "60+" : minutes} phút</span> : null}
    </span>
  );
}

export function FeedCard({
  item,
  isMine,
  onChange,
  onDelete,
}: {
  item: FeedItem;
  isMine: boolean;
  onChange: (next: FeedItem) => void;
  onDelete: () => void;
}) {
  const [menu, setMenu] = useState(false);

  async function toggle(emoji: string) {
    // Cập nhật lạc quan rồi đồng bộ với server
    const before = item.reactions;
    const has = before.find((r) => r.emoji === emoji);
    let optimistic: ReactionSummary[];
    if (has?.mine) {
      optimistic = before
        .map((r) => (r.emoji === emoji ? { ...r, count: r.count - 1, mine: false } : r))
        .filter((r) => r.count > 0);
    } else if (has) {
      optimistic = before.map((r) => (r.emoji === emoji ? { ...r, count: r.count + 1, mine: true } : r));
    } else {
      optimistic = [...before, { emoji, count: 1, mine: true }];
    }
    onChange({ ...item, reactions: optimistic });
    try {
      const res = await fetch(`/api/checkins/${item.id}/reactions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emoji }),
      });
      if (!res.ok) throw new Error();
      const data = (await res.json()) as { reactions: ReactionSummary[] };
      onChange({ ...item, reactions: data.reactions });
    } catch {
      onChange({ ...item, reactions: before });
      toast.error("Không thả được emoji, thử lại nhé");
    }
  }

  return (
    <article>
      <div className="mb-2 flex items-center gap-2 px-1">
        <Avatar name={item.userName} id={item.userId} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{item.userName}</p>
          <p className="text-xs text-muted-foreground">{relativeTime(item.createdAt)}</p>
        </div>
        <SkillBadge skill={item.skill} minutes={item.minutes} />
        {isMine && (
          <div className="relative">
            <button onClick={() => setMenu((v) => !v)} className="p-1 text-muted-foreground" aria-label="Tuỳ chọn">
              <MoreHorizontal className="size-5" />
            </button>
            {menu && (
              <button
                onClick={() => {
                  setMenu(false);
                  onDelete();
                }}
                className="absolute top-8 right-0 z-10 rounded-lg border bg-popover px-4 py-2 text-sm whitespace-nowrap text-destructive shadow"
              >
                Xoá check-in
              </button>
            )}
          </div>
        )}
      </div>

      <div className="relative">
        <Photo id={item.id} alt={item.caption ?? `Check-in của ${item.userName}`} className="aspect-square w-full rounded-[1.75rem]" />
        {item.caption && (
          <div className="absolute inset-x-0 bottom-0 flex justify-center p-4">
            <span className="max-w-[85%] rounded-full bg-black/55 px-4 py-2 text-center text-sm text-white backdrop-blur">
              {item.caption}
            </span>
          </div>
        )}
      </div>

      <div className="mt-2 flex gap-1.5 px-1">
        {REACTION_EMOJIS.map((e) => {
          const r = item.reactions.find((x) => x.emoji === e);
          return (
            <button
              key={e}
              onClick={() => toggle(e)}
              className={cn(
                "flex h-9 min-w-11 items-center justify-center gap-1 rounded-full border px-2.5 text-base transition-transform active:scale-90",
                r?.mine ? "border-primary/60 bg-primary/15" : "border-transparent bg-secondary/60",
              )}
              aria-label={`Thả ${e}`}
              aria-pressed={!!r?.mine}
            >
              {e}
              {r && r.count > 0 && <span className="text-xs font-semibold">{r.count}</span>}
            </button>
          );
        })}
      </div>
    </article>
  );
}
