// Việt Nam cố định UTC+7, không có giờ mùa hè → tính tay, không phụ thuộc Intl của máy
const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
const vn = (d: Date) => new Date(d.getTime() + VN_OFFSET_MS);
const pad = (n: number) => String(n).padStart(2, "0");

export function vnDateString(d = new Date()) {
  const v = vn(d);
  return `${v.getUTCFullYear()}-${pad(v.getUTCMonth() + 1)}-${pad(v.getUTCDate())}`;
}

export function addDays(ymd: string, n: number) {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const weekdayLabel = (ymd: string) => WEEKDAYS[new Date(`${ymd}T00:00:00Z`).getUTCDay()];

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function relativeTime(iso: string, now = new Date()) {
  const t = new Date(iso);
  const s = Math.max(0, Math.round((now.getTime() - t.getTime()) / 1000));
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24 && vnDateString(t) === vnDateString(now)) return `${h} h ago`;
  const v = vn(t);
  const time = `${pad(v.getUTCHours())}:${pad(v.getUTCMinutes())}`;
  if (vnDateString(t) === addDays(vnDateString(now), -1)) return `yesterday, ${time}`;
  return `${MONTHS[v.getUTCMonth()]} ${v.getUTCDate()}, ${time}`;
}
