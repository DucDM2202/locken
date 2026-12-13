import Link from "next/link";
import { Plus } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { ProfileForm } from "@/components/groups/forms";
import { InviteLink } from "@/components/groups/invite-link";
import { InstallGuide } from "@/components/install-guide";
import { LeaveGroupButton } from "@/components/me/leave-group-button";
import { SignOutButton } from "@/components/me/sign-out-button";
import { buttonVariants } from "@/components/ui/button";
import { requirePageUser } from "@/lib/authz";
import { getUserGroups } from "@/lib/queries";
import { getUserStreak } from "@/lib/streak";
import { cn } from "@/lib/utils";

export default async function MePage() {
  const me = await requirePageUser("/me");
  const [groups, streak] = await Promise.all([getUserGroups(me.id), getUserStreak(me.id)]);

  return (
    <main className="pt-safe mx-auto w-full max-w-md space-y-8 px-4 pb-8">
      <header className="flex items-center gap-3 pt-4">
        <Avatar name={me.name} id={me.id} className="size-14 text-xl" />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-bold">{me.name}</h1>
          <p className="truncate text-sm text-muted-foreground">{me.email}</p>
        </div>
        <span className="rounded-full bg-primary/15 px-3 py-1 font-semibold text-primary">🔥 {streak}</span>
      </header>

      <InstallGuide />

      <section className="space-y-3">
        <h2 className="font-semibold">Nhóm của tôi</h2>
        {groups.map((g) => (
          <div key={g.id} className="space-y-3 rounded-2xl bg-card p-4">
            <div className="flex items-baseline justify-between gap-2">
              <Link href={`/feed?g=${g.id}`} className="truncate font-semibold">
                {g.name}
              </Link>
              <span className="shrink-0 text-xs text-muted-foreground">{g.memberCount}/10 người</span>
            </div>
            <InviteLink code={g.inviteCode} groupName={g.name} />
            <div className="text-right">
              <LeaveGroupButton groupId={g.id} groupName={g.name} />
            </div>
          </div>
        ))}
        <Link href="/groups/new" className={cn(buttonVariants({ variant: "outline" }), "h-12 w-full rounded-xl")}>
          <Plus /> Tạo hoặc tham gia nhóm khác
        </Link>
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold">Hồ sơ</h2>
        <ProfileForm defaultName={me.name} />
      </section>

      <SignOutButton />
    </main>
  );
}
