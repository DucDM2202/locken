import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { createVideoPlayer } from "expo-video";

/** Cắt vuông ở giữa và thu về 1080x1080 JPEG (khớp khung xem trước vuông). Web: media.web.ts */
export async function squareJpeg(source: Parameters<typeof ImageManipulator.manipulate>[0], width: number, height: number) {
  const side = Math.min(width, height);
  const ctx = ImageManipulator.manipulate(source);
  ctx.crop({ originX: (width - side) / 2, originY: (height - side) / 2, width: side, height: side });
  ctx.resize({ width: 1080, height: 1080 });
  const img = await ctx.renderAsync();
  const out = await img.saveAsync({ format: SaveFormat.JPEG, compress: 0.85 });
  return out.uri;
}

/** Ảnh bìa cho video: khung hình đầu (expo-video), cắt vuông. */
export async function videoPoster(uri: string) {
  const player = createVideoPlayer(uri);
  try {
    const [thumb] = await player.generateThumbnailsAsync(0);
    return await squareJpeg(thumb, thumb.width, thumb.height);
  } finally {
    player.release();
  }
}
