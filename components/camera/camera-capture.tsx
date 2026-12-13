"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { RefreshCcw, RotateCcw, Send, Zap } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { MINUTE_OPTIONS, SKILL_LABELS, SKILLS, type Skill } from "@/lib/skills";
import { cn } from "@/lib/utils";
import { CameraHelp, type CameraProblem } from "./camera-help";

type Facing = "user" | "environment";
type Shot = { blob: Blob; url: string; id: string };

const OUTPUT_SIZE = 1080;

function newId() {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export function CameraCapture({ streak, checkedToday }: { streak: number; checkedToday: boolean }) {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Component này chỉ render trên client (xem camera-loader.tsx), nên đọc localStorage ngay được
  const [facing, setFacing] = useState<Facing>(() =>
    localStorage.getItem("facing") === "user" ? "user" : "environment",
  );
  const [status, setStatus] = useState<"starting" | "live" | CameraProblem>("starting");
  const [hasMultipleCams, setHasMultipleCams] = useState(true);
  const [flash, setFlash] = useState(false);
  const [shot, setShot] = useState<Shot | null>(null);

  const [caption, setCaption] = useState("");
  const [skill, setSkill] = useState<Skill | null>(() => {
    const s = localStorage.getItem("lastSkill") as Skill | null;
    return s && SKILLS.includes(s) ? s : null;
  });
  const [minutes, setMinutes] = useState<number | null>(null);
  const [sending, setSending] = useState(false);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  const start = useCallback(async () => {
    stop();
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setStatus("insecure");
      return;
    }
    setStatus("starting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: facing },
          width: { ideal: 1920 },
          height: { ideal: 1920 },
        },
      });
      streamRef.current = stream;
      const v = videoRef.current;
      if (v) {
        v.srcObject = stream;
        await v.play().catch(() => {});
      }
      setStatus("live");
      navigator.mediaDevices
        .enumerateDevices()
        .then((d) => setHasMultipleCams(d.filter((x) => x.kind === "videoinput").length > 1))
        .catch(() => {});
    } catch (e) {
      const name = (e as DOMException)?.name;
      if (name === "NotAllowedError" || name === "SecurityError") setStatus("denied");
      else if (name === "NotFoundError" || name === "OverconstrainedError") setStatus("nocamera");
      else if (name === "NotReadableError") setStatus("busy");
      else setStatus("error");
    }
  }, [facing, stop]);

  // Bật camera khi chưa có ảnh; tắt khi rời trang hoặc app chạy nền
  useEffect(() => {
    if (shot) return;
    // Camera là hệ thống bên ngoài: effect này đồng bộ trạng thái của nó vào React
    // eslint-disable-next-line react-hooks/set-state-in-effect
    start();
    const onVis = () => {
      if (document.visibilityState === "hidden") stop();
      else start();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      stop();
    };
  }, [shot, start, stop]);

  function flip() {
    const next: Facing = facing === "user" ? "environment" : "user";
    localStorage.setItem("facing", next);
    setFacing(next);
  }

  function capture() {
    const v = videoRef.current;
    if (!v || status !== "live" || !v.videoWidth) return;
    const s = Math.min(v.videoWidth, v.videoHeight);
    const sx = (v.videoWidth - s) / 2;
    const sy = (v.videoHeight - s) / 2;
    const canvas = document.createElement("canvas");
    canvas.width = OUTPUT_SIZE;
    canvas.height = OUTPUT_SIZE;
    const ctx = canvas.getContext("2d")!;
    if (facing === "user") {
      ctx.translate(OUTPUT_SIZE, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(v, sx, sy, s, s, 0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
    setFlash(true);
    setTimeout(() => setFlash(false), 150);
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          toast.error("Không chụp được, thử lại nhé");
          return;
        }
        stop();
        setShot({ blob, url: URL.createObjectURL(blob), id: newId() });
      },
      "image/jpeg",
      0.85,
    );
  }

  function retake() {
    if (shot) URL.revokeObjectURL(shot.url);
    setShot(null);
  }

  async function send() {
    if (!shot || !skill || sending) return;
    setSending(true);
    const fd = new FormData();
    fd.set("id", shot.id); // giữ nguyên id khi gửi lại để không bị trùng
    fd.set("photo", shot.blob, "photo.jpg");
    fd.set("skill", skill);
    if (caption.trim()) fd.set("caption", caption.trim());
    if (minutes) fd.set("minutes", String(minutes));
    try {
      const res = await fetch("/api/checkins", { method: "POST", body: fd });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        if (res.status === 401) {
          router.push("/login?next=/camera");
          return;
        }
        throw new Error(data.error ?? `Lỗi ${res.status}`);
      }
      localStorage.setItem("lastSkill", skill);
      toast.success("Đã check-in! 🔥");
      URL.revokeObjectURL(shot.url);
      router.push("/feed");
      router.refresh();
    } catch (e) {
      setSending(false);
      const offline = typeof navigator !== "undefined" && !navigator.onLine;
      toast.error(
        offline
          ? "Mất mạng rồi. Ảnh vẫn ở đây, có mạng thì bấm Gửi lại."
          : e instanceof TypeError
            ? "Không gửi được (mạng yếu?). Bấm Gửi lại nhé."
            : (e as Error).message,
      );
    }
  }

  const problem = status !== "starting" && status !== "live" ? status : null;

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-3">
      <header className="pt-safe flex h-14 items-center justify-between px-1">
        <span className="text-lg font-bold">StudyLocket</span>
        <span
          className={cn(
            "flex items-center gap-1 rounded-full px-3 py-1 text-sm font-semibold",
            checkedToday ? "bg-primary/15 text-primary" : "bg-secondary text-muted-foreground",
          )}
          title="Streak của bạn"
        >
          🔥 {streak}
          {checkedToday && <span className="ml-1 text-xs">✓ hôm nay</span>}
        </span>
      </header>

      {/* Khung vuông */}
      <div className="relative aspect-square w-full overflow-hidden rounded-[2rem] bg-neutral-900">
        {!shot && (
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            className={cn(
              "size-full object-cover",
              facing === "user" && "-scale-x-100",
              status !== "live" && "opacity-0",
            )}
          />
        )}
        {shot && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={shot.url} alt="Ảnh vừa chụp" className="size-full object-cover" />
        )}
        {shot && (
          <div className="absolute inset-x-0 bottom-0 flex justify-center p-4">
            <input
              value={caption}
              onChange={(e) => setCaption(e.target.value.slice(0, 40))}
              maxLength={40}
              placeholder="Thêm caption…"
              enterKeyHint="done"
              className="w-full max-w-[85%] rounded-full bg-black/55 px-4 py-2.5 text-center text-base text-white backdrop-blur placeholder:text-white/60 focus:outline-none"
            />
          </div>
        )}
        {status === "starting" && !shot && (
          <div className="absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">
            Đang mở camera…
          </div>
        )}
        {problem && !shot && <CameraHelp problem={problem} onRetry={start} />}
        {flash && <div className="absolute inset-0 bg-white/80" />}
      </div>

      {!shot ? (
        <div className="flex flex-1 items-center justify-between px-8 py-6">
          <div className="size-12" />
          <button
            onClick={capture}
            disabled={status !== "live"}
            aria-label="Chụp"
            className="flex size-20 items-center justify-center rounded-full border-4 border-primary transition-transform active:scale-90 disabled:opacity-40"
          >
            <span className="size-16 rounded-full bg-white" />
          </button>
          {hasMultipleCams ? (
            <button
              onClick={flip}
              aria-label="Đổi camera"
              className="flex size-12 items-center justify-center rounded-full bg-secondary active:scale-90"
            >
              <RefreshCcw className="size-5" />
            </button>
          ) : (
            <div className="size-12" />
          )}
        </div>
      ) : (
        <div className="space-y-4 py-4">
          <div>
            <p className="mb-2 px-1 text-xs font-medium text-muted-foreground">Hôm nay học gì?</p>
            <div className="grid grid-cols-3 gap-2">
              {SKILLS.map((s) => (
                <button
                  key={s}
                  onClick={() => setSkill(s)}
                  className={cn(
                    "h-11 rounded-xl border text-sm font-medium transition-colors",
                    skill === s
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card",
                  )}
                >
                  {SKILL_LABELS[s].emoji} {SKILL_LABELS[s].label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 px-1 text-xs font-medium text-muted-foreground">Bao nhiêu phút? (tuỳ chọn)</p>
            <div className="flex gap-2">
              {MINUTE_OPTIONS.map((m) => (
                <button
                  key={m}
                  onClick={() => setMinutes(minutes === m ? null : m)}
                  className={cn(
                    "h-10 flex-1 rounded-full border text-sm font-medium",
                    minutes === m ? "border-primary bg-primary/15 text-primary" : "border-border bg-card",
                  )}
                >
                  {m === 60 ? "60+" : m}
                </button>
              ))}
            </div>
          </div>
          <div className="flex gap-3 pt-1">
            <Button
              variant="secondary"
              onClick={retake}
              disabled={sending}
              className="h-12 flex-1 rounded-xl text-base"
            >
              <RotateCcw /> Chụp lại
            </Button>
            <Button
              onClick={send}
              disabled={!skill || sending}
              className="h-12 flex-[2] rounded-xl text-base font-semibold"
            >
              {sending ? (
                "Đang gửi…"
              ) : (
                <>
                  <Send /> {skill ? "Gửi" : "Chọn kỹ năng"}
                </>
              )}
            </Button>
          </div>
        </div>
      )}
      {!shot && !checkedToday && status === "live" && (
        <p className="flex items-center justify-center gap-1 pb-2 text-xs text-muted-foreground">
          <Zap className="size-3" /> Chụp sách, màn hình app, vở ghi… làm bằng chứng hôm nay
        </p>
      )}
    </div>
  );
}
