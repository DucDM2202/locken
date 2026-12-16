/** Cộng/trừ ngày cho chuỗi 'YYYY-MM-DD' (ngày học theo giờ VN do Postgres tính). */
export function addDays(ymd: string, n: number) {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Thứ Hai đầu tuần (tuần tính từ thứ Hai) của ngày 'YYYY-MM-DD'. */
export function weekStart(ymd: string) {
  const dow = new Date(`${ymd}T00:00:00Z`).getUTCDay(); // 0 = Chủ nhật
  return addDays(ymd, -((dow + 6) % 7));
}
