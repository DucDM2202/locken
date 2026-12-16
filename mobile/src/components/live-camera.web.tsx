import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
// Import thẳng bản web (tsc mặc định resolve @/lib/media về bản native)
import { drawSquare } from "@/lib/media.web";

type Props = {
  style?: StyleProp<ViewStyle>;
  facing?: "front" | "back";
  mirror?: boolean;
  mode?: "picture" | "video";
  videoBitrate?: number;
  onCameraReady?: () => void;
  onMountError?: (e: { message: string }) => void;
  onRecordingProgress?: (e: { duration: number }) => void;
  /** Chỉ có ý nghĩa trên native, web bỏ qua */
  videoQuality?: string;
};

export type LiveCameraHandle = {
  takePictureAsync: (opts?: unknown) => Promise<{ uri: string; width: number; height: number }>;
  recordAsync: (opts?: { maxDuration?: number }) => Promise<{ uri: string; poster?: string }>;
  stopRecording: () => void;
};

// Safari (iPhone) ghi H.264/AAC trong mp4: server nhận (chữ ký ftyp) và Android phát được. Không nhận webm.
const MP4_TYPES = ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4;codecs=avc1,mp4a", "video/mp4"];

/**
 * Camera trên trình duyệt: luôn là hình trực tiếp từ getUserMedia (không bao giờ chọn file),
 * chụp bằng <canvas>, quay bằng MediaRecorder; ảnh bìa video chụp ngay lúc bắt đầu quay.
 */
export const LiveCamera = forwardRef<LiveCameraHandle, Props>(function LiveCamera(
  { style, facing = "back", mirror = false, mode = "picture", videoBitrate, onCameraReady, onMountError, onRecordingProgress },
  ref,
) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const cb = useRef({ onCameraReady, onMountError, onRecordingProgress });
  useEffect(() => {
    cb.current = { onCameraReady, onMountError, onRecordingProgress };
  });

  // Mở camera (thêm micro khi ở chế độ video); đổi camera trước/sau hoặc chế độ thì mở lại
  useEffect(() => {
    let cancelled = false;
    const video = videoRef.current;
    navigator.mediaDevices
      .getUserMedia({
        video: { facingMode: facing === "front" ? "user" : "environment", width: { ideal: 1280 }, height: { ideal: 1280 } },
        audio: mode === "video",
      })
      .then(async (stream) => {
        if (cancelled || !video) return stream.getTracks().forEach((t) => t.stop());
        streamRef.current = stream;
        video.srcObject = stream;
        await video.play().catch(() => {});
        cb.current.onCameraReady?.();
      })
      .catch((e: Error) => {
        if (!cancelled) cb.current.onMountError?.({ message: e?.message ?? String(e) });
      });
    return () => {
      cancelled = true;
      recorderRef.current?.state === "recording" && recorderRef.current.stop();
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      if (video) video.srcObject = null;
    };
  }, [facing, mode]);

  useImperativeHandle(ref, () => ({
    async takePictureAsync() {
      const v = videoRef.current;
      if (!v || !v.videoWidth) throw new Error("Camera isn't ready yet");
      const canvas = document.createElement("canvas");
      canvas.width = v.videoWidth;
      canvas.height = v.videoHeight;
      const ctx = canvas.getContext("2d")!;
      if (mirror) {
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(v, 0, 0);
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.9));
      if (!blob) throw new Error("Couldn't take photo");
      return { uri: URL.createObjectURL(blob), width: canvas.width, height: canvas.height };
    },
    recordAsync({ maxDuration = 5 } = {}) {
      const v = videoRef.current;
      const stream = streamRef.current;
      if (!v || !stream) return Promise.reject(new Error("Camera isn't ready yet"));
      const mimeType = typeof MediaRecorder !== "undefined" ? MP4_TYPES.find((t) => MediaRecorder.isTypeSupported(t)) : undefined;
      if (!mimeType) {
        return Promise.reject(new Error("This browser can't record video in a supported format. Use Safari on iPhone (iOS 15+) or take a photo."));
      }
      return new Promise((resolve, reject) => {
        const poster = drawSquare(v, v.videoWidth, v.videoHeight).catch(() => undefined);
        const rec = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: videoBitrate ?? 2_500_000, audioBitsPerSecond: 96_000 });
        recorderRef.current = rec;
        const chunks: Blob[] = [];
        const t0 = Date.now();
        const tick = setInterval(() => cb.current.onRecordingProgress?.({ duration: (Date.now() - t0) / 1000 }), 250);
        const limit = setTimeout(() => rec.state === "recording" && rec.stop(), maxDuration * 1000);
        rec.ondataavailable = (e) => e.data.size > 0 && chunks.push(e.data);
        rec.onerror = () => reject(new Error("Recording failed"));
        rec.onstop = async () => {
          clearInterval(tick);
          clearTimeout(limit);
          recorderRef.current = null;
          if (chunks.length === 0) return reject(new Error("No video was recorded"));
          resolve({ uri: URL.createObjectURL(new Blob(chunks, { type: "video/mp4" })), poster: await poster });
        };
        rec.start(250);
      });
    },
    stopRecording() {
      if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    },
  }));

  return (
    <View style={style}>
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        style={{ width: "100%", height: "100%", objectFit: "cover", transform: mirror ? "scaleX(-1)" : undefined }}
      />
    </View>
  );
});
