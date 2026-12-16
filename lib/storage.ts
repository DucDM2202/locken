import { randomBytes } from "node:crypto";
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

/** Ảnh đại diện: cắt vuông 256x256 WebP. Tên file ngẫu nhiên để app tự bỏ cache khi đổi ảnh. */
export async function saveAvatar(input: Buffer, userId: string) {
  const out = await sharp(input, { failOn: "error" })
    .rotate()
    .resize(256, 256, { fit: "cover" })
    .webp({ quality: 80 })
    .toBuffer();
  const rel = `${userId}/avatar-${randomBytes(6).toString("hex")}.webp`;
  await fs.mkdir(path.dirname(resolveUpload(rel)), { recursive: true });
  await fs.writeFile(resolveUpload(rel), out, { flag: "wx" });
  return rel;
}

/** Khoá phiên bản avatar gửi cho app (tên file), app ghép thành /api/avatars/<userId>?v=<khoá> */
export const avatarKey = (rel: string | null | undefined) => (rel ? rel.split("/").pop()! : null);

/** Voice note tối đa 60 giây AAC (~64 kbps ≈ 0,5 MB); chừa dư cho bitrate cao hơn */
export const MAX_VOICE_BYTES = 2 * 1024 * 1024;

/**
 * File .m4a (MP4/AAC) do app ghi: kiểm tra chữ ký "ftyp" ở byte 4 để không nhận file bất kỳ.
 * Lưu nguyên file, cạnh ảnh của cùng check-in.
 */
export async function saveVoice(input: Buffer, userId: string, studyDate: string, id: string) {
  if (input.length < 12 || input.subarray(4, 8).toString("latin1") !== "ftyp") {
    throw new Error("Không phải file m4a");
  }
  const voicePath = `${userId}/${studyDate}/${id}.m4a`;
  await fs.mkdir(path.dirname(resolveUpload(voicePath)), { recursive: true });
  await fs.writeFile(resolveUpload(voicePath), input, { flag: "wx" });
  return voicePath;
}

/** Video ≤ 5 giây do app quay (720p, ~2,5 Mbps ≈ 1,6 MB); chừa dư cho máy không theo bitrate yêu cầu */
export const MAX_VIDEO_BYTES = 10 * 1024 * 1024;
export const MAX_VIDEO_SECONDS = 5;

/** Video .mp4 do app quay: kiểm tra chữ ký "ftyp" như voice note, lưu nguyên file cạnh ảnh bìa. */
export async function saveVideo(input: Buffer, userId: string, studyDate: string, id: string) {
  if (input.length < 12 || input.subarray(4, 8).toString("latin1") !== "ftyp") {
    throw new Error("Không phải file mp4");
  }
  const videoPath = `${userId}/${studyDate}/${id}.mp4`;
  await fs.mkdir(path.dirname(resolveUpload(videoPath)), { recursive: true });
  await fs.writeFile(resolveUpload(videoPath), input, { flag: "wx" });
  return videoPath;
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

/** Như streamFile nhưng hỗ trợ header Range (trình phát video Android xin từng đoạn). */
export async function streamFileRange(rel: string, rangeHeader: string | null) {
  const abs = resolveUpload(rel);
  const stat = await fs.stat(/*turbopackIgnore: true*/ abs);
  const range = parseRange(rangeHeader, stat.size);
  if (range === "unsatisfiable") return { size: stat.size, mtime: stat.mtime, range, stream: null };
  const stream = Readable.toWeb(createReadStream(/*turbopackIgnore: true*/ abs, range ?? undefined)) as ReadableStream;
  return { size: stat.size, mtime: stat.mtime, range, stream };
}

/**
 * Đọc header Range "bytes=a-b" (một khoảng). Trả null nếu không có/không hợp lệ (khi đó gửi cả file),
 * "unsatisfiable" nếu nằm ngoài file.
 */
export function parseRange(header: string | null, size: number): { start: number; end: number } | null | "unsatisfiable" {
  const m = header?.match(/^bytes=(\d*)-(\d*)$/);
  if (!m || (m[1] === "" && m[2] === "")) return null;
  let start: number;
  let end: number;
  if (m[1] === "") {
    // "bytes=-N": N byte cuối
    start = Math.max(0, size - Number(m[2]));
    end = size - 1;
  } else {
    start = Number(m[1]);
    end = m[2] === "" ? size - 1 : Math.min(Number(m[2]), size - 1);
  }
  if (start >= size || start > end) return "unsatisfiable";
  return { start, end };
}

/** Xoá toàn bộ ảnh của một user (khi xoá tài khoản). */
export async function deleteUserUploads(userId: string) {
  if (!/^[A-Za-z0-9_-]+$/.test(userId)) throw new Error("userId không hợp lệ");
  await fs.rm(resolveUpload(userId), { recursive: true, force: true });
}
