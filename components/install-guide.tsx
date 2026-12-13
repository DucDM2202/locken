"use client";

import { useEffect, useState } from "react";
import { detectOS, isStandalone, useIsClient } from "@/hooks/use-client-info";
import { Button } from "@/components/ui/button";

type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

/** Hướng dẫn "Thêm vào Màn hình chính". Ẩn khi đã mở từ icon (standalone). */
export function InstallGuide({ compact = false }: { compact?: boolean }) {
  const client = useIsClient();
  const os = client ? detectOS() : null;
  const standalone = client ? isStandalone() : true;
  const [bip, setBip] = useState<BIPEvent | null>(null);

  useEffect(() => {
    const onBip = (e: Event) => {
      e.preventDefault();
      setBip(e as BIPEvent);
    };
    window.addEventListener("beforeinstallprompt", onBip);
    return () => window.removeEventListener("beforeinstallprompt", onBip);
  }, []);

  if (!os) return null;
  if (standalone) {
    return compact ? null : <p className="text-sm text-muted-foreground">✅ Bạn đang dùng app đã cài trên màn hình chính.</p>;
  }

  return (
    <div className="space-y-3 rounded-2xl border border-primary/30 bg-primary/5 p-4 text-sm">
      <p className="font-semibold">📲 Cài app lên màn hình chính</p>
      {os === "ios" ? (
        <ol className="list-decimal space-y-1 pl-5 text-muted-foreground">
          <li>Mở trang này bằng <b className="text-foreground">Safari</b></li>
          <li>
            Bấm nút <b className="text-foreground">Chia sẻ</b> (ô vuông có mũi tên lên)
          </li>
          <li>
            Chọn <b className="text-foreground">Thêm vào MH chính</b> → <b className="text-foreground">Thêm</b>
          </li>
          <li>Mở app từ icon mới để chụp nhanh hơn</li>
        </ol>
      ) : os === "android" ? (
        bip ? (
          <Button
            className="h-11 w-full rounded-xl"
            onClick={async () => {
              await bip.prompt();
              setBip(null);
            }}
          >
            Cài app
          </Button>
        ) : (
          <ol className="list-decimal space-y-1 pl-5 text-muted-foreground">
            <li>Mở trang này bằng <b className="text-foreground">Chrome</b></li>
            <li>
              Bấm menu <b className="text-foreground">⋮</b> → <b className="text-foreground">Cài đặt ứng dụng</b> (hoặc
              Thêm vào màn hình chính)
            </li>
          </ol>
        )
      ) : (
        <p className="text-muted-foreground">Mở link này trên điện thoại để cài app.</p>
      )}
    </div>
  );
}
