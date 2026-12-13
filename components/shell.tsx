import Link from "next/link";
import { ChevronLeft } from "lucide-react";

/** Khung cho các trang ngoài thanh tab (onboarding, nhóm, mời). */
export function Shell({
  title,
  back,
  children,
}: {
  title: string;
  back?: string;
  children: React.ReactNode;
}) {
  return (
    <main className="pt-safe pb-safe mx-auto flex min-h-dvh w-full max-w-md flex-col px-5">
      <header className="flex h-14 items-center gap-2">
        {back && (
          <Link href={back} className="-ml-2 rounded-full p-2 text-muted-foreground" aria-label="Quay lại">
            <ChevronLeft className="size-6" />
          </Link>
        )}
        <h1 className="text-lg font-semibold">{title}</h1>
      </header>
      <div className="flex flex-1 flex-col pb-8">{children}</div>
    </main>
  );
}
