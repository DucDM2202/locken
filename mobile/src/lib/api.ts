import * as SecureStore from "expo-secure-store";
import { API_URL } from "./config";
import type { Skill } from "./skills";

const TOKEN_KEY = "session_token";
let token: string | null = null;

export async function loadToken() {
  token = await SecureStore.getItemAsync(TOKEN_KEY);
  return token;
}
export async function saveToken(t: string | null) {
  token = t;
  if (t) await SecureStore.setItemAsync(TOKEN_KEY, t);
  else await SecureStore.deleteItemAsync(TOKEN_KEY);
}
export const getToken = () => token;
export const authHeaders = (): Record<string, string> =>
  token ? { Authorization: `Bearer ${token}` } : {};

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
  ) {
    super(message);
  }
}

/** Gọi khi server trả 401 (phiên hết hạn) để app quay về màn đăng nhập */
let onUnauthorized: () => void = () => {};
export const setUnauthorizedHandler = (fn: () => void) => (onUnauthorized = fn);

export async function api<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, headers, ...rest } = init;
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...rest,
      headers: {
        ...(json !== undefined ? { "Content-Type": "application/json" } : {}),
        ...authHeaders(),
        ...(headers as Record<string, string>),
      },
      body: json !== undefined ? JSON.stringify(json) : (rest.body as BodyInit | undefined),
    });
  } catch {
    throw new ApiError(0, "Can't reach the server. Check your connection and try again.");
  }
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith("/api/auth/")) onUnauthorized();
    throw new ApiError(
      res.status,
      String(data.error ?? data.message ?? `Error ${res.status}`),
      data.code as string | undefined,
    );
  }
  return data as T;
}

// ---------- Kiểu dữ liệu từ server ----------

export type Group = { id: string; name: string; inviteCode: string; role: string; memberCount: number };
export type Me = {
  user: { id: string; name: string; email: string };
  groups: Group[];
  streak: number;
  checkedToday: boolean;
};
export type ReactionSummary = { emoji: string; count: number; mine: boolean };
export type FeedItem = {
  id: string;
  userId: string;
  userName: string;
  studyDate: string;
  caption: string | null;
  skill: Skill;
  minutes: number | null;
  createdAt: string;
  reactions: ReactionSummary[];
};
export type FeedPage = { items: FeedItem[]; nextCursor: string | null };
export type CalendarCell = { id: string; caption: string | null; skill: Skill; minutes: number | null; createdAt: string };
export type CalendarData = {
  today: string;
  days: string[];
  members: { id: string; name: string }[];
  cells: Record<string, CalendarCell[]>;
  groupStreak: number;
  myStreak: number;
  meDone: boolean;
  missing: { id: string; name: string }[];
};
export type InvitePreview = {
  group: { id: string; name: string };
  code: string;
  members: { id: string; name: string; role: string }[];
  isMember: boolean;
};

export const photoUrl = (id: string, size: "full" | "thumb" = "full") =>
  `${API_URL}/api/photos/${id}?size=${size}`;

/** Đăng nhập / đăng ký qua Better Auth; server trả token phiên (plugin bearer) */
export async function authRequest(path: "/api/auth/sign-in/email" | "/api/auth/sign-up/email", body: object) {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Can't reach the server. Check your connection and try again.");
  }
  const data = (await res.json().catch(() => ({}))) as { token?: string; code?: string; message?: string };
  if (!res.ok) throw new ApiError(res.status, data.message ?? `Error ${res.status}`, data.code);
  const t = res.headers.get("set-auth-token") ?? data.token;
  if (!t) throw new ApiError(500, "The server did not return a session");
  await saveToken(t);
}

export const AUTH_ERRORS: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "Wrong email or password",
  USER_ALREADY_EXISTS: "This email already has an account. Please sign in",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "This email already has an account. Please sign in",
  PASSWORD_TOO_SHORT: "Password must be at least 8 characters",
  INVALID_EMAIL: "Invalid email",
  INVALID_PASSWORD: "Wrong password",
};

export function errorMessage(e: unknown) {
  if (e instanceof ApiError) {
    if (e.code && AUTH_ERRORS[e.code]) return AUTH_ERRORS[e.code];
    if (e.status === 429) return "Too many attempts, please wait a moment";
    return e.message;
  }
  return "Something went wrong, please try again";
}

/** uuid v4 cho id check-in (để gửi lại không bị trùng) */
export function newId() {
  const h = "0123456789abcdef";
  let s = "";
  for (let i = 0; i < 36; i++) {
    if (i === 8 || i === 13 || i === 18 || i === 23) s += "-";
    else if (i === 14) s += "4";
    else if (i === 19) s += h[(Math.random() * 4) | 8];
    else s += h[(Math.random() * 16) | 0];
  }
  return s;
}
