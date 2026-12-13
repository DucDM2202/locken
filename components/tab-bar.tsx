"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Camera, CalendarDays, Images, User } from "lucide-react";
import { cn } from "@/lib/utils";

function Tab({ href, label, icon: Icon }: { href: string; label: string; icon: typeof Camera }) {
  const active = usePathname().startsWith(href);
  return (
    <Link
      href={href}
      className={cn(
        "flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px]",
        active ? "text-foreground" : "text-muted-foreground",
      )}
    >
      <Icon className="size-6" strokeWidth={active ? 2.4 : 1.8} />
      {label}
    </Link>
  );
}

export function TabBar() {
  const onCamera = usePathname().startsWith("/camera");
  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-white/5 bg-background/90 backdrop-blur-lg">
      <div className="mx-auto grid h-16 max-w-md grid-cols-[1fr_auto_1fr] items-center px-2">
        <div className="flex">
          <Tab href="/feed" label="Feed" icon={Images} />
          <Tab href="/calendar" label="Lịch" icon={CalendarDays} />
        </div>
        <Link
          href="/camera"
          aria-label="Camera"
          className={cn(
            "mx-3 -mt-7 flex size-16 items-center justify-center rounded-full border-4 border-background shadow-lg transition-transform active:scale-95",
            onCamera ? "bg-primary text-primary-foreground" : "bg-primary/90 text-primary-foreground",
          )}
        >
          <Camera className="size-7" strokeWidth={2.2} />
        </Link>
        <div className="flex">
          <Tab href="/me" label="Tôi" icon={User} />
          <div className="flex-1" />
        </div>
      </div>
    </nav>
  );
}
