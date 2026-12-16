import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { db } from "@/db";
import { checkins, user } from "@/db/schema";
import { parseRange } from "@/lib/storage";
import { purgeOldVideos, videoRetentionDays } from "@/lib/video-retention";

async function videoCheckin(userId: string, daysAgo: number) {
  const [row] = await db
    .insert(checkins)
    .values({
      userId,
      photoPath: `${userId}/a.jpg`,
      thumbPath: `${userId}/a.webp`,
      skill: "vocab",
      videoPath: `${userId}/${randomUUID()}.mp4`,
      videoSeconds: 4,
      createdAt: new Date(Date.now() - daysAgo * 86_400_000),
    })
    .returning({ id: checkins.id });
  return row.id;
}

describe("dọn video cũ", () => {
  it("xoá video quá hạn, giữ ảnh bìa và video còn mới", async () => {
    const id = `u_${randomUUID().slice(0, 8)}`;
    await db.insert(user).values({ id, name: "v", email: `${id}@test.local` });
    const old = await videoCheckin(id, 40);
    const fresh = await videoCheckin(id, 10);

    expect(await purgeOldVideos(30)).toBeGreaterThanOrEqual(1);
    const [o] = await db.select().from(checkins).where(eq(checkins.id, old));
    const [f] = await db.select().from(checkins).where(eq(checkins.id, fresh));
    expect(o.videoPath).toBeNull();
    expect(o.videoSeconds).toBeNull();
    expect(o.photoPath).toBe(`${id}/a.jpg`);
    expect(f.videoPath).not.toBeNull();
    expect(await purgeOldVideos(0)).toBe(0);
  });

  it("đọc VIDEO_RETENTION_DAYS", () => {
    const before = process.env.VIDEO_RETENTION_DAYS;
    delete process.env.VIDEO_RETENTION_DAYS;
    expect(videoRetentionDays()).toBe(30);
    process.env.VIDEO_RETENTION_DAYS = "0";
    expect(videoRetentionDays()).toBe(0);
    process.env.VIDEO_RETENTION_DAYS = "7";
    expect(videoRetentionDays()).toBe(7);
    if (before === undefined) delete process.env.VIDEO_RETENTION_DAYS;
    else process.env.VIDEO_RETENTION_DAYS = before;
  });
});

describe("header Range", () => {
  it("đọc các dạng bytes=", () => {
    expect(parseRange(null, 100)).toBeNull();
    expect(parseRange("bytes=0-", 100)).toEqual({ start: 0, end: 99 });
    expect(parseRange("bytes=10-19", 100)).toEqual({ start: 10, end: 19 });
    expect(parseRange("bytes=90-500", 100)).toEqual({ start: 90, end: 99 });
    expect(parseRange("bytes=-10", 100)).toEqual({ start: 90, end: 99 });
    expect(parseRange("bytes=100-", 100)).toBe("unsatisfiable");
    expect(parseRange("bytes=5-1", 100)).toBe("unsatisfiable");
    expect(parseRange("bytes=0-1,5-6", 100)).toBeNull();
  });
});
