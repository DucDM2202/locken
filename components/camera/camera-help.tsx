"use client";

import { detectOS, useIsClient } from "@/hooks/use-client-info";
import { Button } from "@/components/ui/button";

export type CameraProblem = "denied" | "nocamera" | "busy" | "insecure" | "error";

export function CameraHelp({ problem, onRetry }: { problem: CameraProblem; onRetry: () => void }) {
  const os = useIsClient() ? detectOS() : "other";

  let title = "Không mở được camera";
  let body: React.ReactNode = "Thử lại, hoặc đóng app rồi mở lại.";

  if (problem === "denied") {
    title = "App chưa được dùng camera";
    body =
      os === "ios" ? (
        <ol className="list-decimal space-y-1 pl-5 text-left">
          <li>
            Mở <b>Cài đặt</b> → <b>Safari</b> → <b>Camera</b> → chọn <b>Cho phép</b>
          </li>
          <li>Nếu đã cài app lên màn hình chính: xoá app khỏi đa nhiệm rồi mở lại</li>
          <li>Hoặc trong Safari: bấm <b>aA</b> trên thanh địa chỉ → Cài đặt trang web → Camera</li>
        </ol>
      ) : os === "android" ? (
        <ol className="list-decimal space-y-1 pl-5 text-left">
          <li>Bấm biểu tượng ổ khoá / cài đặt cạnh địa chỉ trang</li>
          <li>
            Chọn <b>Quyền</b> → <b>Camera</b> → <b>Cho phép</b>
          </li>
          <li>Nếu đã cài app: giữ icon app → Thông tin ứng dụng → Quyền → Camera</li>
        </ol>
      ) : (
        "Bấm biểu tượng camera / ổ khoá trên thanh địa chỉ và cho phép camera."
      );
  } else if (problem === "nocamera") {
    title = "Không tìm thấy camera";
    body = "Thiết bị này không có camera phù hợp.";
  } else if (problem === "busy") {
    title = "Camera đang bận";
    body = "Một app khác đang dùng camera. Đóng app đó rồi thử lại.";
  } else if (problem === "insecure") {
    title = "Cần HTTPS để dùng camera";
    body = "Mở app qua địa chỉ https:// (không phải http://).";
  }

  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 overflow-y-auto p-6 text-center">
      <div className="text-4xl">📷</div>
      <p className="font-semibold">{title}</p>
      <div className="text-sm text-muted-foreground">{body}</div>
      <Button onClick={onRetry} variant="secondary" className="h-11 rounded-xl px-6">
        Thử lại
      </Button>
    </div>
  );
}
