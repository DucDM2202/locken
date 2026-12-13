export const VN_TZ = "Asia/Ho_Chi_Minh";

/** 'YYYY-MM-DD' của ngày hiện tại theo giờ Việt Nam (chỉ để hiển thị; ngày lưu do Postgres tính). */
export function vnDateString(d = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: VN_TZ }).format(d);
}

export function addDays(ymd: string, n: number) {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

const WEEKDAYS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
export function weekdayLabel(ymd: string) {
  return WEEKDAYS[new Date(`${ymd}T00:00:00Z`).getUTCDay()];
}

export function relativeTime(iso: string | Date, now = new Date()) {
  const t = typeof iso === "string" ? new Date(iso) : iso;
  const s = Math.max(0, Math.round((now.getTime() - t.getTime()) / 1000));
  if (s < 60) return "vừa xong";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} phút trước`;
  const h = Math.round(m / 60);
  if (h < 24 && vnDateString(t) === vnDateString(now)) return `${h} giờ trước`;
  const time = new Intl.DateTimeFormat("vi-VN", {
    timeZone: VN_TZ,
    hour: "2-digit",
    minute: "2-digit",
  }).format(t);
  if (vnDateString(t) === addDays(vnDateString(now), -1)) return `hôm qua, ${time}`;
  const day = new Intl.DateTimeFormat("vi-VN", {
    timeZone: VN_TZ,
    day: "numeric",
    month: "numeric",
  }).format(t);
  return `${day}, ${time}`;
}
