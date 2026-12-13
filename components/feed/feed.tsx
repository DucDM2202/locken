"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { buttonVariants } from "@/components/ui/button";
import type { FeedItem } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { FeedCard } from "./feed-card";
import { useGroupEvents } from "./use-group-events";

export function Feed({
  groupId,
  meId,
  initial,
}: {
  groupId: string;
  meId: string;
  initial: { items: FeedItem[]; nextCursor: string | null };
}) {
  const [items, setItems] = useState(initial.items);
  const [cursor, setCursor] = useState(initial.nextCursor);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const sentinel = useRef<HTMLDivElement>(null);

  const upsert = useCallback((item: FeedItem, prepend = true) => {
    setItems((prev) => {
      const i = prev.findIndex((x) => x.id === item.id);
      if (i >= 0) {
        const copy = prev.slice();
        copy[i] = item;
        return copy;
      }
      return prepend ? [item, ...prev] : [...prev, item];
    });
  }, []);

  const fetchItem = useCallback(async (id: string) => {
    const res = await fetch(`/api/checkins/${id}`, { cache: "no-store" });
    return res.ok ? ((await res.json()) as FeedItem) : null;
  }, []);

  const refreshTop = useCallback(async () => {
    const res = await fetch(`/api/groups/${groupId}/feed`, { cache: "no-store" });
    if (!res.ok) return;
    const data = (await res.json()) as { items: FeedItem[]; nextCursor: string | null };
    setItems((prev) => {
      const fresh = new Map(data.items.map((x) => [x.id, x]));
      const rest = prev.filter((x) => !fresh.has(x.id));
      return [...data.items, ...rest].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    });
  }, [groupId]);

  useGroupEvents(groupId, {
    onCheckin: async ({ checkinId }) => {
      const item = await fetchItem(checkinId);
      if (item) upsert(item);
    },
    onReaction: async ({ checkinId }) => {
      const item = await fetchItem(checkinId);
      if (item) setItems((prev) => prev.map((x) => (x.id === item.id ? item : x)));
    },
    onReconnect: refreshTop,
  });

  const loadMore = useCallback(async () => {
    if (!cursor || loadingMore) return;
    setLoadingMore(true);
    setLoadError(false);
    try {
      const res = await fetch(`/api/groups/${groupId}/feed?cursor=${encodeURIComponent(cursor)}`, {
        cache: "no-store",
      });
      if (!res.ok) throw new Error();
      const data = (await res.json()) as { items: FeedItem[]; nextCursor: string | null };
      setItems((prev) => {
        const seen = new Set(prev.map((x) => x.id));
        return [...prev, ...data.items.filter((x) => !seen.has(x.id))];
      });
      setCursor(data.nextCursor);
    } catch {
      setLoadError(true);
    } finally {
      setLoadingMore(false);
    }
  }, [cursor, groupId, loadingMore]);

  useEffect(() => {
    const el = sentinel.current;
    if (!el || !cursor) return;
    const io = new IntersectionObserver((e) => e[0].isIntersecting && loadMore(), {
      rootMargin: "600px",
    });
    io.observe(el);
    return () => io.disconnect();
  }, [cursor, loadMore]);

  async function onDelete(id: string) {
    if (!confirm("Xoá check-in này?")) return;
    const res = await fetch(`/api/checkins?id=${id}`, { method: "DELETE" });
    if (res.ok) setItems((prev) => prev.filter((x) => x.id !== id));
    else toast.error("Không xoá được");
  }

  if (items.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-8 text-center">
        <div className="text-5xl">🌱</div>
        <p className="font-semibold">Nhóm chưa có ảnh nào</p>
        <p className="text-sm text-muted-foreground">Mở màn đầu tiên cho cả nhóm nào!</p>
        <Link href="/camera" className={cn(buttonVariants(), "h-11 rounded-xl px-6")}>
          Chụp check-in
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 px-3 pb-6">
      {items.map((it) => (
        <FeedCard
          key={it.id}
          item={it}
          isMine={it.userId === meId}
          onChange={(next) => upsert(next)}
          onDelete={() => onDelete(it.id)}
        />
      ))}
      <div ref={sentinel} className="flex h-12 items-center justify-center text-sm text-muted-foreground">
        {loadingMore && "Đang tải…"}
        {loadError && (
          <button onClick={loadMore} className="underline">
            Lỗi mạng, bấm để thử lại
          </button>
        )}
        {!cursor && items.length > 3 && "Hết rồi ✨"}
      </div>
    </div>
  );
}
