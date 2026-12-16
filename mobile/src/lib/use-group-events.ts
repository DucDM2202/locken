import { fetch } from "expo/fetch";
import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import { authHeaders } from "./api";
import { API_URL } from "./config";

type Handlers = {
  onCheckin?: (e: { checkinId: string; userId: string }) => void;
  onReaction?: (e: { checkinId: string }) => void;
  onNudge?: (e: { fromUserId: string; fromName: string; toUserId: string }) => void;
  onComment?: (e: { checkinId: string }) => void;
  /** Tin nhắn riêng gửi cho tôi (server chỉ gửi qua kênh riêng của tôi) */
  onMessage?: (e: { fromUserId: string; messageId: string }) => void;
  /** Kết nối lại sau khi rớt mạng / app quay lại từ nền: nên tải lại dữ liệu */
  onReconnect?: () => void;
};

/** Nghe Server-Sent Events của nhóm bằng streaming fetch; tự kết nối lại. */
export function useGroupEvents(groupId: string | undefined, handlers: Handlers) {
  const ref = useRef(handlers);
  useEffect(() => {
    ref.current = handlers;
  });

  useEffect(() => {
    if (!groupId) return;
    let stopped = false;
    let controller: AbortController | null = null;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let connectedOnce = false;

    const dispatch = (event: string, data: string) => {
      try {
        if (event === "ready") {
          if (connectedOnce) ref.current.onReconnect?.();
          connectedOnce = true;
        } else if (event === "checkin") ref.current.onCheckin?.(JSON.parse(data));
        else if (event === "reaction") ref.current.onReaction?.(JSON.parse(data));
        else if (event === "nudge") ref.current.onNudge?.(JSON.parse(data));
        else if (event === "comment") ref.current.onComment?.(JSON.parse(data));
        else if (event === "message") ref.current.onMessage?.(JSON.parse(data));
      } catch {}
    };

    const connect = async () => {
      controller?.abort();
      controller = new AbortController();
      try {
        const res = await fetch(`${API_URL}/api/groups/${groupId}/events`, {
          headers: { Accept: "text/event-stream", ...authHeaders() },
          signal: controller.signal,
        });
        if (!res.ok || !res.body) throw new Error(`SSE ${res.status}`);
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buf = "";
        while (!stopped) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += decoder.decode(value, { stream: true });
          let i: number;
          while ((i = buf.indexOf("\n\n")) >= 0) {
            const block = buf.slice(0, i);
            buf = buf.slice(i + 2);
            let event = "message";
            const data: string[] = [];
            for (const line of block.split("\n")) {
              if (line.startsWith("event:")) event = line.slice(6).trim();
              else if (line.startsWith("data:")) data.push(line.slice(5).trim());
            }
            dispatch(event, data.join("\n"));
          }
        }
      } catch {
        // rớt mạng hoặc bị huỷ
      }
      if (!stopped && AppState.currentState === "active") retry = setTimeout(connect, 3000);
    };

    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") {
        clearTimeout(retry);
        void connect();
      } else {
        clearTimeout(retry);
        controller?.abort();
      }
    });

    void connect();
    return () => {
      stopped = true;
      clearTimeout(retry);
      sub.remove();
      controller?.abort();
    };
  }, [groupId]);
}
