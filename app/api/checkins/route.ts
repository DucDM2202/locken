import { randomUUID } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { checkins, SKILLS, type Skill } from "@/db/schema";
import { HttpError, isUuid, requireUser, withErrors } from "@/lib/authz";
import { publishToUserGroups } from "@/lib/events";
import { deleteFiles, savePhoto } from "@/lib/storage";

export const runtime = "nodejs";

const MAX_BYTES = 8 * 1024 * 1024;

export const POST = withErrors(async (req: Request) => {
  const me = await requireUser();

  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > MAX_BYTES + 64 * 1024) throw new HttpError(413, "Ảnh quá lớn (tối đa 8 MB)");

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    throw new HttpError(400, "Dữ liệu gửi lên không hợp lệ");
  }

  const photo = form.get("photo");
  if (!(photo instanceof File) || photo.size === 0) throw new HttpError(400, "Thiếu ảnh");
  if (photo.size > MAX_BYTES) throw new HttpError(413, "Ảnh quá lớn (tối đa 8 MB)");
  if (!photo.type.startsWith("image/")) throw new HttpError(415, "Chỉ nhận file ảnh");

  const skill = String(form.get("skill") ?? "") as Skill;
  if (!SKILLS.includes(skill)) throw new HttpError(400, "Chọn một kỹ năng");

  const caption = String(form.get("caption") ?? "").trim().slice(0, 40) || null;

  const minutesRaw = form.get("minutes");
  let minutes: number | null = null;
  if (minutesRaw !== null && minutesRaw !== "") {
    minutes = Number(minutesRaw);
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 300) {
      throw new HttpError(400, "Số phút không hợp lệ");
    }
  }

  // Client tự sinh id để bấm Gửi lại (khi mạng chập chờn) không tạo trùng check-in
  const clientId = String(form.get("id") ?? "");
  const id = isUuid(clientId) ? clientId.toLowerCase() : randomUUID();

  const [existing] = await db
    .select({ id: checkins.id, userId: checkins.userId })
    .from(checkins)
    .where(eq(checkins.id, id));
  if (existing) {
    if (existing.userId !== me.id) throw new HttpError(409, "Trùng id");
    return Response.json({ id, duplicate: true });
  }

  const buf = Buffer.from(await photo.arrayBuffer());
  let files: { photoPath: string; thumbPath: string } | null = null;

  try {
    await db.transaction(async (tx) => {
      // now() cố định trong một transaction, nên ngày này khớp với default của study_date
      const [{ today }] = await tx.execute<{ today: string }>(
        sql`select to_char((now() at time zone 'Asia/Ho_Chi_Minh')::date, 'YYYY-MM-DD') as today`,
      );
      try {
        files = await savePhoto(buf, me.id, today, id);
      } catch {
        throw new HttpError(400, "Không đọc được ảnh");
      }
      await tx.insert(checkins).values({
        id,
        userId: me.id,
        photoPath: files.photoPath,
        thumbPath: files.thumbPath,
        caption,
        skill,
        minutes,
      });
    });
  } catch (e) {
    // Không để lại ảnh mồ côi
    const f = files as { photoPath: string; thumbPath: string } | null;
    if (f) await deleteFiles(f.photoPath, f.thumbPath);
    throw e;
  }

  await publishToUserGroups(me.id, { type: "checkin", checkinId: id, userId: me.id });
  return Response.json({ id }, { status: 201 });
});

export const DELETE = withErrors(async (req: Request) => {
  const me = await requireUser();
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!isUuid(id)) throw new HttpError(400, "id không hợp lệ");
  const [row] = await db
    .delete(checkins)
    .where(and(eq(checkins.id, id), eq(checkins.userId, me.id)))
    .returning({ photoPath: checkins.photoPath, thumbPath: checkins.thumbPath });
  if (!row) throw new HttpError(403, "Chỉ xoá được ảnh của mình");
  await deleteFiles(row.photoPath, row.thumbPath);
  return Response.json({ ok: true });
});
