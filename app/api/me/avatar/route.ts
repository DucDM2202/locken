import { eq } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/schema";
import { HttpError, requireUser, withErrors } from "@/lib/authz";
import { avatarKey, deleteFiles, saveAvatar } from "@/lib/storage";

export const runtime = "nodejs";

const MAX_BYTES = 8 * 1024 * 1024;

async function currentPath(userId: string) {
  const [u] = await db.select({ avatarPath: user.avatarPath }).from(user).where(eq(user.id, userId));
  return u?.avatarPath ?? null;
}

/** Đổi ảnh đại diện: multipart "photo" (ảnh bất kỳ, server cắt vuông 256x256). */
export const POST = withErrors(async (req: Request) => {
  const me = await requireUser();
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BYTES + 64 * 1024) throw new HttpError(413, "Photo is too large (max 8 MB)");
  const form = await req.formData().catch(() => null);
  const photo = form?.get("photo");
  if (!(photo instanceof File) || photo.size === 0) throw new HttpError(400, "Photo is missing");
  if (photo.size > MAX_BYTES) throw new HttpError(413, "Photo is too large (max 8 MB)");

  let rel: string;
  try {
    rel = await saveAvatar(Buffer.from(await photo.arrayBuffer()), me.id);
  } catch {
    throw new HttpError(400, "Could not read the photo");
  }
  const old = await currentPath(me.id);
  await db.update(user).set({ avatarPath: rel, updatedAt: new Date() }).where(eq(user.id, me.id));
  await deleteFiles(old);
  return Response.json({ avatar: avatarKey(rel) });
});

export const DELETE = withErrors(async () => {
  const me = await requireUser();
  const old = await currentPath(me.id);
  await db.update(user).set({ avatarPath: null, updatedAt: new Date() }).where(eq(user.id, me.id));
  await deleteFiles(old);
  return Response.json({ avatar: null });
});
