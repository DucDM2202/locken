import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { groups } from "@/db/schema";
import { InviteLink } from "@/components/groups/invite-link";
import { Shell } from "@/components/shell";
import { buttonVariants } from "@/components/ui/button";
import { isGroupMember, requirePageUser } from "@/lib/authz";
import { cn } from "@/lib/utils";

export default async function InvitePage({ params }: PageProps<"/groups/[id]/invite">) {
  const { id } = await params;
  const me = await requirePageUser(`/groups/${id}/invite`);
  if (!(await isGroupMember(me.id, id))) notFound();
  const [g] = await db.select().from(groups).where(eq(groups.id, id));
  if (!g) notFound();

  return (
    <Shell title="Mời bạn bè" back="/me">
      <div className="mb-6 text-center">
        <div className="mb-2 text-5xl">🎉</div>
        <h2 className="text-xl font-bold">{g.name}</h2>
        <p className="text-sm text-muted-foreground">Gửi link này cho cả nhóm (tối đa 10 người)</p>
      </div>
      <InviteLink code={g.inviteCode} groupName={g.name} />
      <div className="mt-auto pt-10">
        <Link href="/camera" className={cn(buttonVariants(), "h-12 w-full rounded-xl text-base font-semibold")}>
          Chụp check-in đầu tiên 📸
        </Link>
      </div>
    </Shell>
  );
}
