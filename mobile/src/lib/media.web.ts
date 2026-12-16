/**
 * Bản web của media.ts: dùng <canvas> của trình duyệt (nhanh, không cần thư viện).
 * Kết quả là blob: URL, upload bằng lib/upload.web.ts.
 */
const SIDE = 1080;

/** Vẽ phần vuông ở giữa của ảnh/khung video ra JPEG 1080x1080. */
export function drawSquare(src: CanvasImageSource, width: number, height: number): Promise<string> {
  const side = Math.min(width, height);
  const canvas = document.createElement("canvas");
  canvas.width = SIDE;
  canvas.height = SIDE;
  canvas.getContext("2d")!.drawImage(src, (width - side) / 2, (height - side) / 2, side, side, 0, 0, SIDE, SIDE);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(URL.createObjectURL(b)) : reject(new Error("Couldn't save the image"))), "image/jpeg", 0.85),
  );
}

export async function squareJpeg(source: string | unknown, width: number, height: number) {
  const img = new Image();
  img.src = source as string;
  await img.decode();
  return drawSquare(img, width || img.naturalWidth, height || img.naturalHeight);
}

/** Dự phòng (thường live-camera.web.tsx đã chụp sẵn ảnh bìa lúc bắt đầu quay). */
export async function videoPoster(uri: string) {
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.src = uri;
  await new Promise<void>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("Couldn't read the video")), 5000);
    video.addEventListener("loadeddata", () => (clearTimeout(t), resolve()), { once: true });
    video.load();
  });
  return drawSquare(video, video.videoWidth, video.videoHeight);
}
