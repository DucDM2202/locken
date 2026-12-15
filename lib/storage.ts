import { createReadStream } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import sharp from "sharp";

// Thư mục ảnh nằm ngoài mã nguồn, chỉ biết lúc chạy: báo bundler đừng trace
export const UPLOAD_DIR = path.resolve(
  /*turbopackIgnore: true*/ process.env.UPLOAD_DIR ?? "./.data/uploads",
);

/** Đường dẫn tuyệt đối, chặn mọi kiểu ../ thoát ra ngoài UPLOAD_DIR. */
export function resolveUpload(rel: string) {
  const abs = path.resolve(/*turbopackIgnore: true*/ UPLOAD_DIR, rel);
  if (!abs.startsWith(UPLOAD_DIR + path.sep)) throw new Error("Đường dẫn ảnh không hợp lệ");
  return abs;
}

/** Từ ảnh gốc tạo bản 1080x1080 JPEG và thumbnail 240x240 WebP, ghi xuống đĩa. */
export async function savePhoto(input: Buffer, userId: string, studyDate: string, id: string) {
  const dir = `${userId}/${studyDate}`;
  const photoPath = `${dir}/${id}.jpg`;
  const thumbPath = `${dir}/${id}_thumb.webp`;

  const base = sharp(input, { failOn: "error" }).rotate(); // xoay theo EXIF
  const [full, thumb] = await Promise.all([
    base.clone().resize(1080, 1080, { fit: "cover" }).jpeg({ quality: 80, mozjpeg: true }).toBuffer(),
    base.clone().resize(240, 240, { fit: "cover" }).webp({ quality: 70 }).toBuffer(),
  ]);

  await fs.mkdir(path.dirname(resolveUpload(photoPath)), { recursive: true });
  await fs.writeFile(resolveUpload(photoPath), full, { flag: "wx" });
  await fs.writeFile(resolveUpload(thumbPath), thumb, { flag: "wx" });
  return { photoPath, thumbPath };
}

export async function deleteFiles(...rels: (string | null | undefined)[]) {
  await Promise.all(
    rels.filter(Boolean).map((r) => fs.rm(resolveUpload(r!), { force: true }).catch(() => {})),
  );
}

export async function streamFile(rel: string) {
  const abs = resolveUpload(rel);
  const stat = await fs.stat(/*turbopackIgnore: true*/ abs);
  const stream = Readable.toWeb(createReadStream(/*turbopackIgnore: true*/ abs)) as ReadableStream;
  return { stream, size: stat.size, mtime: stat.mtime };
}

/** Xoá toàn bộ ảnh của một user (khi xoá tài khoản). */
export async function deleteUserUploads(userId: string) {
  if (!/^[A-Za-z0-9_-]+$/.test(userId)) throw new Error("userId không hợp lệ");
  await fs.rm(resolveUpload(userId), { recursive: true, force: true });
}
