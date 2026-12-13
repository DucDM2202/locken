"use client";

import { useEffect, useRef } from "react";

type Handlers = {
  onCheckin?: (e: { checkinId: string; userId: string }) => void;
  onReaction?: (e: { checkinId: string }) => void;
  /** Gọi khi kết nối lại sau khi rớt mạng: nên tải lại dữ liệu */
  onReconnect?: () => void;
};

/** Nghe SSE của nhóm, tự kết nối lại khi rớt mạng / app quay lại từ nền. */
export function useGroupEvents(groupId: string, handlers: Handlers) {
  const ref = useRef(handlers);
  useEffect(() => {
    ref.current = handlers;
  });

  useEffect(() => {
    let es: EventSource | null = null;
    let connectedOnce = false;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;

    const connect = () => {
      es?.close();
      es = new EventSource(`/api/groups/${groupId}/events`);
      es.addEventListener("ready", () => {
        if (connectedOnce) ref.current.onReconnect?.();
        connectedOnce = true;
      });
      es.addEventListener("checkin", (m) => ref.current.onCheckin?.(JSON.parse((m as MessageEvent).data)));
      es.addEventListener("reaction", (m) => ref.current.onReaction?.(JSON.parse((m as MessageEvent).data)));
      es.onerror = () => {
        // Trình duyệt tự kết nối lại nếu còn CONNECTING; nếu đã CLOSED thì tự mở lại
        if (es?.readyState === EventSource.CLOSED) {
          clearTimeout(retryTimer);
          retryTimer = setTimeout(connect, 5000);
        }
      };
    };

    const onVisible = () => {
      if (document.visibilityState === "visible" && (!es || es.readyState === EventSource.CLOSED)) {
        connect();
      }
    };
    const onOnline = () => connect();

    connect();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onOnline);
    return () => {
      clearTimeout(retryTimer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onOnline);
      es?.close();
    };
  }, [groupId]);
}
