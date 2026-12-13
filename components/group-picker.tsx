"use client";

import { ChevronDown } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";

export function GroupPicker({
  groups,
  currentId,
}: {
  groups: { id: string; name: string }[];
  currentId: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const current = groups.find((g) => g.id === currentId);

  if (groups.length <= 1) {
    return <h1 className="truncate text-lg font-semibold">{current?.name}</h1>;
  }

  return (
    <label className="relative flex min-w-0 items-center gap-1">
      <span className="truncate text-lg font-semibold">{current?.name}</span>
      <ChevronDown className="size-5 shrink-0 text-muted-foreground" />
      <select
        aria-label="Chọn nhóm"
        className="absolute inset-0 opacity-0"
        value={currentId}
        onChange={(e) => {
          const id = e.target.value;
          document.cookie = `g=${id}; path=/; max-age=31536000; samesite=lax`;
          router.push(`${pathname}?g=${id}`);
        }}
      >
        {groups.map((g) => (
          <option key={g.id} value={g.id}>
            {g.name}
          </option>
        ))}
      </select>
    </label>
  );
}
