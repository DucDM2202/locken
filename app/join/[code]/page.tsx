import Link from "next/link";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { groups } from "@/db/schema";
import { Avatar } from "@/components/avatar";
import { JoinByCodeForm } from "@/components/groups/forms";
import { Shell } from "@/components/shell";
import { buttonVariants } from "@/components/ui/button";
import { requirePageUser } from "@/lib/authz";
import { normalizeInviteCode } from "@/lib/invite";
import { getGroupMembers } from "@/lib/queries";
import { cn } from "@/lib/utils";

export default async function JoinPage({ params }: PageProps<"/join/[code]">) {
  const code = normalizeInviteCode((await params).code);
  // Ai có link mời (đã đăng nhập) đều xem được tên nhóm và thành viên: đó là mục đích của link
  const me = await requirePageUser(`/join/${code}`);
  const [g] = await db.select().from(groups).where(eq(groups.inviteCode, code));

  if (!g) {
    return (
      <Shell title="Link mời" back="/camera">
        <p className="text-muted-foreground">Link mời không đúng hoặc nhóm đã bị xoá.</p>
      </Shell>
    );
  }

  const members = await getGroupMembers(g.id);
  const already = members.some((m) => m.id === me.id);

  return (
    <Shell title="Lời mời vào nhóm">
      <div className="mb-6 text-center">
        <div className="mb-2 text-5xl">📚</div>
        <h2 className="text-2xl font-bold">{g.name}</h2>
        <p className="text-sm text-muted-foreground">{members.length} thành viên</p>
      </div>
      <ul className="mb-8 space-y-2">
        {members.map((m) => (
          <li key={m.id} className="flex items-center gap-3 rounded-xl bg-card px-3 py-2">
            <Avatar name={m.name} id={m.id} />
            <span className="flex-1">{m.name}</span>
            {m.role === "owner" && <span className="text-xs text-muted-foreground">trưởng nhóm</span>}
          </li>
        ))}
      </ul>
      <div className="mt-auto">
        {already ? (
          <Link href={`/feed?g=${g.id}`} className={cn(buttonVariants(), "h-12 w-full rounded-xl text-base font-semibold")}>
            Bạn đã ở trong nhóm, mở feed
          </Link>
        ) : (
          <JoinByCodeForm defaultCode={code} />
        )}
      </div>
    </Shell>
  );
}

