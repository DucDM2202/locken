/**
 * Nhắc học buổi tối bằng thông báo cục bộ (lên lịch ngay trên máy, không qua server, không cần FCM).
 * Lên lịch sẵn 21:00 cho 14 ngày tới, bỏ hôm nay nếu đã học; mỗi lần mở app / check-in thì xếp lại.
 */
import { kv } from "./kv";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

/** Bản web (reminders.web.ts) = false: màn Me ẩn phần nhắc học */
export const REMINDERS_SUPPORTED = true;

const PREF_KEY = "reminders"; // "off" = tắt; mặc định bật
const ASKED_KEY = "remindersAsked";
const CHANNEL = "reminders";
const HOUR = 21;
const DAYS_AHEAD = 14;

export async function isReminderEnabled() {
  return (await kv.get(PREF_KEY)) !== "off";
}

async function hasPermission() {
  const p = await Notifications.getPermissionsAsync();
  return p.granted;
}

/** Hỏi quyền thông báo (Android 13+). Trả về đã được cho phép chưa. */
export async function requestReminderPermission() {
  await kv.set(ASKED_KEY, "1");
  if (await hasPermission()) return true;
  const p = await Notifications.requestPermissionsAsync();
  return p.granted;
}

/** Sau lần check-in đầu tiên: hỏi quyền một lần (lúc người dùng thấy rõ lợi ích nhất). */
export async function askReminderPermissionOnce() {
  if (!(await isReminderEnabled())) return;
  if (await kv.get(ASKED_KEY)) return;
  await requestReminderPermission();
}

export async function setReminderEnabled(on: boolean) {
  await kv.set(PREF_KEY, on ? "on" : "off");
  if (!on) {
    await cancelReminders();
    return false;
  }
  return requestReminderPermission();
}

export async function cancelReminders() {
  await Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});
}

let lastKey = "";

/** Xếp lại lịch nhắc theo trạng thái hiện tại. Gọi thoải mái: không đổi gì thì bỏ qua (trừ khi force). */
export async function syncReminders(checkedToday: boolean, force = false) {
  if (force) lastKey = "";
  try {
    if (!(await isReminderEnabled()) || !(await hasPermission())) {
      await cancelReminders();
      lastKey = "";
      return;
    }
    const now = new Date();
    const key = `${now.toDateString()}|${checkedToday}|${now.getHours() >= HOUR}`;
    if (key === lastKey) return;
    lastKey = key;

    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync(CHANNEL, {
        name: "Study reminders",
        // AndroidImportance được export lại qua `export *` từ file types: tsc thấy, eslint-plugin-import thì không
        // eslint-disable-next-line import/namespace
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }
    await cancelReminders();
    for (let i = 0; i < DAYS_AHEAD; i++) {
      const at = new Date(now);
      at.setDate(now.getDate() + i);
      at.setHours(HOUR, 0, 0, 0);
      if (i === 0 && (checkedToday || at <= now)) continue;
      await Notifications.scheduleNotificationAsync({
        content: {
          title: "🔥 Keep your streak going",
          body: "You haven't checked in today. Snap a quick photo of what you're studying!",
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL },
      });
    }
  } catch {
    // Không có quyền / chạy trong môi trường không hỗ trợ: bỏ qua, lần sau thử lại
    lastKey = "";
  }
}
