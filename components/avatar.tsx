import { cn } from "@/lib/utils";

const COLORS = [
  "bg-rose-500/80",
  "bg-amber-500/80",
  "bg-emerald-500/80",
  "bg-sky-500/80",
  "bg-violet-500/80",
  "bg-pink-500/80",
  "bg-teal-500/80",
  "bg-orange-500/80",
];

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function Avatar({ name, id, className }: { name: string; id?: string; className?: string }) {
  return (
    <span
      className={cn(
        "flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-white",
        COLORS[hash(id ?? name) % COLORS.length],
        className,
      )}
    >
      {name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}
