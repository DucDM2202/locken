"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { leaveGroupAction } from "@/app/actions";

export function LeaveGroupButton({ groupId, groupName }: { groupId: string; groupName: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      disabled={pending}
      className="text-xs text-muted-foreground underline-offset-2 hover:underline"
      onClick={() => {
        if (!confirm(`Rời nhóm "${groupName}"?`)) return;
        start(async () => {
          const r = await leaveGroupAction(groupId);
          if (r?.error) toast.error(r.error);
          else toast.success("Đã rời nhóm");
        });
      }}
    >
      {pending ? "…" : "Rời nhóm"}
    </button>
  );
}
