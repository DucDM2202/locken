import * as SecureStore from "expo-secure-store";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { AppState } from "react-native";
import { api, authRequest, loadToken, saveToken, setUnauthorizedHandler, type Group, type Me } from "./api";
import { cancelReminders, syncReminders } from "./reminders";

type Session = {
  ready: boolean;
  me: Me | null;
  /** Nhóm đang xem ở Feed / Lịch */
  group: Group | null;
  setGroupId: (id: string) => void;
  refresh: () => Promise<Me | null>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const Ctx = createContext<Session | null>(null);
const GROUP_KEY = "current_group";

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [me, setMe] = useState<Me | null>(null);
  const [groupId, setGroupIdState] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const data = await api<Me>("/api/me");
      setMe(data);
      return data;
    } catch {
      return null;
    }
  }, []);

  const clear = useCallback(async () => {
    await cancelReminders();
    await saveToken(null);
    setMe(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => void clear());
    (async () => {
      const [t, g] = await Promise.all([loadToken(), SecureStore.getItemAsync(GROUP_KEY)]);
      setGroupIdState(g);
      if (t) {
        try {
          setMe(await api<Me>("/api/me"));
        } catch {
          // Mất mạng lúc mở app: giữ token, màn hình sẽ cho thử lại
        }
      }
      setReady(true);
    })();
  }, [clear]);

  // Quay lại app từ nền: cập nhật streak, lời chọc mới, trạng thái hôm nay
  useEffect(() => {
    const sub = AppState.addEventListener("change", (st) => {
      if (st === "active" && me) void refresh();
    });
    return () => sub.remove();
  }, [me, refresh]);

  // Nhắc học 21:00: xếp lại khi đăng nhập hoặc khi trạng thái "hôm nay đã học" đổi
  const checkedToday = me?.checkedToday;
  useEffect(() => {
    if (checkedToday !== undefined) void syncReminders(checkedToday);
  }, [checkedToday]);

  const setGroupId = useCallback((id: string) => {
    setGroupIdState(id);
    void SecureStore.setItemAsync(GROUP_KEY, id);
  }, []);

  const value = useMemo<Session>(() => {
    const groups = me?.groups ?? [];
    const group = groups.find((g) => g.id === groupId) ?? groups[0] ?? null;
    return {
      ready,
      me,
      group,
      setGroupId,
      refresh,
      signIn: async (email, password) => {
        await authRequest("/api/auth/sign-in/email", { email, password });
        await refresh();
      },
      signUp: async (name, email, password) => {
        await authRequest("/api/auth/sign-up/email", { name, email, password });
        await refresh();
      },
      signOut: async () => {
        await api("/api/auth/sign-out", { method: "POST", json: {} }).catch(() => {});
        await clear();
      },
    };
  }, [ready, me, groupId, setGroupId, refresh, clear]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useSession phải nằm trong SessionProvider");
  return s;
}
