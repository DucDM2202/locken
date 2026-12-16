import { and, inArray, isNotNull, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { checkins } from "@/db/schema";
import { deleteFiles } from "@/lib/storage";

const BATCH = 500;

/** Số ngày giữ video (VIDEO_RETENTION_DAYS, mặc định 30). 0 = giữ mãi. */
export function videoRetentionDays() {
  const raw = process.env.VIDEO_RETENTION_DAYS;
  const n = raw === undefined || raw === "" ? 30 : Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

/**
 * Xoá file video của check-in cũ hơn `days` ngày, đặt video_path/video_seconds về null.
 * Ảnh bìa (photo_path) giữ nguyên nên feed, lịch và streak không đổi. Trả về số video đã xoá.
 */
export async function purgeOldVideos(days: number) {
  if (!(days > 0)) return 0;
  let total = 0;
  for (;;) {
    const rows = await db
      .select({ id: checkins.id, videoPath: checkins.videoPath })
      .from(checkins)
      .where(and(isNotNull(checkins.videoPath), lt(checkins.createdAt, sql`now() - make_interval(days => ${days})`)))
      .limit(BATCH);
    if (rows.length === 0) break;
    // Gỡ khỏi DB trước rồi mới xoá file: lỡ xoá file lỗi thì chỉ còn file mồ côi, không có link hỏng
    await db
      .update(checkins)
      .set({ videoPath: null, videoSeconds: null })
      .where(inArray(checkins.id, rows.map((r) => r.id)));
    await deleteFiles(...rows.map((r) => r.videoPath));
    total += rows.length;
    if (rows.length < BATCH) break;
  }
  return total;
}

let started = false;

/** Chạy dọn video 1 phút sau khi server khởi động, rồi mỗi 6 giờ (trong process, không cần cron). */
export function startVideoRetention() {
  const days = videoRetentionDays();
  if (started || days === 0) return;
  started = true;
  const run = () =>
    purgeOldVideos(days)
      .then((n) => n > 0 && console.log(`[videos] removed ${n} video(s) older than ${days} days`))
      .catch((e) => console.error("[videos] retention failed", e));
  setTimeout(run, 60_000).unref();
  setInterval(run, 6 * 60 * 60_000).unref();
}
