"use client";

import { Check, Copy, Share2 } from "lucide-react";
import { useState } from "react";
import { useIsClient } from "@/hooks/use-client-info";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function InviteLink({ code, groupName }: { code: string; groupName: string }) {
  const client = useIsClient();
  const url = client ? `${window.location.origin}/join/${code}` : `/join/${code}`;
  const canShare = client && typeof navigator.share === "function";
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success("Đã copy link mời");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Không copy được, hãy giữ và copy link bằng tay");
    }
  }

  async function share() {
    try {
      await navigator.share({ title: groupName, text: `Vào nhóm "${groupName}" học tiếng Anh cùng mình nhé!`, url });
    } catch {}
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 rounded-xl border bg-card p-1 pl-3">
        <span className="flex-1 truncate font-mono text-sm text-muted-foreground select-all">{url}</span>
        <Button size="icon-lg" variant="ghost" onClick={copy} aria-label="Copy link mời">
          {copied ? <Check /> : <Copy />}
        </Button>
        {canShare && (
          <Button size="icon-lg" variant="ghost" onClick={share} aria-label="Chia sẻ">
            <Share2 />
          </Button>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        Mã mời: <span className="font-mono tracking-widest text-foreground">{code}</span>
      </p>
    </div>
  );
}
