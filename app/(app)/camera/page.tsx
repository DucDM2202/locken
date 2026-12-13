import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { checkins } from "@/db/schema";
import { CameraLoader } from "@/components/camera/camera-loader";
import { requirePageUser } from "@/lib/authz";
import { getUserStreak } from "@/lib/streak";

export default async function CameraPage() {
  const me = await requirePageUser("/camera");
  const [streak, today] = await Promise.all([
    getUserStreak(me.id),
    db.$count(
      checkins,
      and(
        eq(checkins.userId, me.id),
        eq(checkins.studyDate, sql`(now() at time zone 'Asia/Ho_Chi_Minh')::date`),
      ),
    ),
  ]);
  return <CameraLoader streak={streak} checkedToday={today > 0} />;
}
