"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";

function safeNext(next?: string) {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : undefined;
}

const ERRORS: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "Sai email hoặc mật khẩu",
  USER_ALREADY_EXISTS: "Email này đã có tài khoản, hãy đăng nhập",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "Email này đã có tài khoản, hãy đăng nhập",
  PASSWORD_TOO_SHORT: "Mật khẩu cần ít nhất 8 ký tự",
  INVALID_EMAIL: "Email không hợp lệ",
};

export function AuthForm({
  mode,
  next,
  google,
}: {
  mode: "login" | "signup";
  next?: string;
  google: boolean;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const target = safeNext(next);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setPending(true);
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email")).trim();
    const password = String(f.get("password"));
    const res =
      mode === "login"
        ? await authClient.signIn.email({ email, password })
        : await authClient.signUp.email({ email, password, name: String(f.get("name")).trim() });
    if (res.error) {
      setPending(false);
      setError(
        ERRORS[res.error.code ?? ""] ??
          (res.error.status === 429 ? "Thử quá nhiều lần, đợi một chút" : res.error.message) ??
          "Có lỗi xảy ra",
      );
      return;
    }
    // Tải lại toàn trang để server đọc cookie phiên mới
    const dest = mode === "signup"
      ? `/onboarding${target ? `?next=${encodeURIComponent(target)}` : ""}`
      : (target ?? "/camera");
    window.location.assign(dest);
  }

  async function onGoogle() {
    setPending(true);
    await authClient.signIn.social({ provider: "google", callbackURL: target ?? "/camera" });
  }

  const other = mode === "login" ? "/signup" : "/login";
  const otherHref = target ? `${other}?next=${encodeURIComponent(target)}` : other;

  return (
    <div className="space-y-6">
      <form onSubmit={onSubmit} className="space-y-4">
        {mode === "signup" && (
          <div className="space-y-2">
            <Label htmlFor="name">Tên hiển thị</Label>
            <Input id="name" name="name" required maxLength={30} autoComplete="nickname" className="h-12 text-base" />
          </div>
        )}
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" required autoComplete="email" inputMode="email" className="h-12 text-base" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Mật khẩu</Label>
          <Input
            id="password"
            name="password"
            type="password"
            required
            minLength={8}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            className="h-12 text-base"
          />
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <Button type="submit" disabled={pending} className="h-12 w-full rounded-xl text-base font-semibold">
          {pending ? "Đang xử lý…" : mode === "login" ? "Đăng nhập" : "Tạo tài khoản"}
        </Button>
      </form>

      {google && (
        <Button variant="outline" onClick={onGoogle} disabled={pending} className="h-12 w-full rounded-xl text-base">
          Tiếp tục với Google
        </Button>
      )}

      <p className="text-center text-sm text-muted-foreground">
        {mode === "login" ? "Chưa có tài khoản? " : "Đã có tài khoản? "}
        <Link href={otherHref} className="font-medium text-primary underline-offset-4 hover:underline">
          {mode === "login" ? "Đăng ký" : "Đăng nhập"}
        </Link>
      </p>
    </div>
  );
}
