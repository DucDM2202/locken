import { randomUUID } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { checkins, SKILLS, type Skill } from "@/db/schema";
import { HttpError, isUuid, requireUser, withErrors } from "@/lib/authz";
import { publishToUserGroups } from "@/lib/events";
import { deleteFiles, MAX_VIDEO_BYTES, MAX_VIDEO_SECONDS, MAX_VOICE_BYTES, savePhoto, saveVideo, saveVoice } from "@/lib/storage";

export const runtime = "nodejs";

const MAX_BYTES = 8 * 1024 * 1024;

export const POST = withErrors(async (req: Request) => {
  const me = await requireUser();

  const len = Number(req.headers.get("content-length") ?? 0);
  // Một check-in có voice note HOẶC video (không cả hai), cộng ảnh (với video: ảnh bìa)
  if (len > MAX_BYTES + Math.max(MAX_VOICE_BYTES, MAX_VIDEO_BYTES) + 64 * 1024) throw new HttpError(413, "Upload is too large");

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    throw new HttpError(400, "Invalid request data");
  }

  const photo = form.get("photo");
  if (!(photo instanceof File) || photo.size === 0) throw new HttpError(400, "Photo is missing");
  if (photo.size > MAX_BYTES) throw new HttpError(413, "Photo is too large (max 8 MB)");
  // App native có thể gửi file không kèm MIME; sharp bên dưới vẫn từ chối mọi thứ không phải ảnh
  if (photo.type && !photo.type.startsWith("image/")) throw new HttpError(415, "Only image files are accepted");

  const skill = String(form.get("skill") ?? "") as Skill;
  if (!SKILLS.includes(skill)) throw new HttpError(400, "Pick a skill");

  const caption = String(form.get("caption") ?? "").trim().slice(0, 40) || null;

  const minutesRaw = form.get("minutes");
  let minutes: number | null = null;
  if (minutesRaw !== null && minutesRaw !== "") {
    minutes = Number(minutesRaw);
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 300) {
      throw new HttpError(400, "Invalid number of minutes");
    }
  }

  // Voice note (tuỳ chọn): file .m4a do app ghi, tối đa 60 giây
  const voice = form.get("voice");
  let voiceSeconds: number | null = null;
  if (voice instanceof File && voice.size > 0) {
    if (voice.size > MAX_VOICE_BYTES) throw new HttpError(413, "Voice note is too large");
    // Không dựa vào MIME (Android có thể gửi application/octet-stream): saveVoice() kiểm tra chữ ký m4a
    voiceSeconds = Math.round(Number(form.get("voiceSeconds")));
    if (!Number.isInteger(voiceSeconds) || voiceSeconds < 1) voiceSeconds = 1;
    voiceSeconds = Math.min(voiceSeconds, 60);
  }

  // Video ngắn (tuỳ chọn): .mp4 ≤ 5 giây, khi đó `photo` là ảnh bìa app cắt từ video
  const video = form.get("video");
  let videoSeconds: number | null = null;
  if (video instanceof File && video.size > 0) {
    if (voiceSeconds !== null) throw new HttpError(400, "A video already has sound, so it can't have a voice note too");
    if (video.size > MAX_VIDEO_BYTES) throw new HttpError(413, "Video is too large");
    // Như voice: không dựa vào MIME, saveVideo() kiểm tra chữ ký mp4
    videoSeconds = Math.round(Number(form.get("videoSeconds")));
    if (!Number.isInteger(videoSeconds) || videoSeconds < 1) videoSeconds = 1;
    videoSeconds = Math.min(videoSeconds, MAX_VIDEO_SECONDS);
  }

  // Client tự sinh id để bấm Gửi lại (khi mạng chập chờn) không tạo trùng check-in
  const clientId = String(form.get("id") ?? "");
  const id = isUuid(clientId) ? clientId.toLowerCase() : randomUUID();

  const [existing] = await db
    .select({ id: checkins.id, userId: checkins.userId })
    .from(checkins)
    .where(eq(checkins.id, id));
  if (existing) {
    if (existing.userId !== me.id) throw new HttpError(409, "Duplicate id");
    return Response.json({ id, duplicate: true });
  }

  const buf = Buffer.from(await photo.arrayBuffer());
  const voiceBuf = voiceSeconds !== null ? Buffer.from(await (voice as File).arrayBuffer()) : null;
  const videoBuf = videoSeconds !== null ? Buffer.from(await (video as File).arrayBuffer()) : null;
  type Saved = { photoPath: string; thumbPath: string; voicePath: string | null; videoPath: string | null };
  let files: Saved | null = null;

  try {
    await db.transaction(async (tx) => {
      // now() cố định trong một transaction, nên ngày này khớp với default của study_date
      const [{ today }] = await tx.execute<{ today: string }>(
        sql`select to_char((now() at time zone 'Asia/Ho_Chi_Minh')::date, 'YYYY-MM-DD') as today`,
      );
      try {
        files = { ...(await savePhoto(buf, me.id, today, id)), voicePath: null, videoPath: null };
      } catch {
        throw new HttpError(400, "Could not read the photo");
      }
      if (voiceBuf) {
        try {
          files.voicePath = await saveVoice(voiceBuf, me.id, today, id);
        } catch {
          throw new HttpError(400, "Could not read the voice note");
        }
      }
      if (videoBuf) {
        try {
          files.videoPath = await saveVideo(videoBuf, me.id, today, id);
        } catch {
          throw new HttpError(400, "Could not read the video");
        }
      }
      await tx.insert(checkins).values({
        id,
        userId: me.id,
        photoPath: files.photoPath,
        thumbPath: files.thumbPath,
        caption,
        skill,
        minutes,
        voicePath: files.voicePath,
        voiceSeconds: files.voicePath ? voiceSeconds : null,
        videoPath: files.videoPath,
        videoSeconds: files.videoPath ? videoSeconds : null,
      });
    });
  } catch (e) {
    // Không để lại ảnh mồ côi
    const f = files as Saved | null;
    if (f) await deleteFiles(f.photoPath, f.thumbPath, f.voicePath, f.videoPath);
    throw e;
  }

  await publishToUserGroups(me.id, { type: "checkin", checkinId: id, userId: me.id });
  return Response.json({ id }, { status: 201 });
});

export const DELETE = withErrors(async (req: Request) => {
  const me = await requireUser();
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!isUuid(id)) throw new HttpError(400, "Invalid id");
  const [row] = await db
    .delete(checkins)
    .where(and(eq(checkins.id, id), eq(checkins.userId, me.id)))
    .returning({
      photoPath: checkins.photoPath,
      thumbPath: checkins.thumbPath,
      voicePath: checkins.voicePath,
      videoPath: checkins.videoPath,
    });
  if (!row) throw new HttpError(403, "You can only delete your own photos");
  await deleteFiles(row.photoPath, row.thumbPath, row.voicePath, row.videoPath);
  return Response.json({ ok: true });
});
