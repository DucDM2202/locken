import { CreateGroupForm, JoinByCodeForm } from "@/components/groups/forms";
import { Shell } from "@/components/shell";
import { requirePageUser } from "@/lib/authz";
import { getUserGroups } from "@/lib/queries";

export default async function NewGroupPage() {
  const me = await requirePageUser("/groups/new");
  const groups = await getUserGroups(me.id);
  return (
    <Shell title="Nhóm học" back={groups.length ? "/me" : undefined}>
      <section className="space-y-2">
        <h2 className="font-semibold">Tạo nhóm mới</h2>
        <p className="text-sm text-muted-foreground">Rủ 2–10 người bạn cùng check-in mỗi ngày.</p>
        <CreateGroupForm />
      </section>
      <div className="my-8 flex items-center gap-3 text-xs text-muted-foreground">
        <div className="h-px flex-1 bg-border" />
        hoặc
        <div className="h-px flex-1 bg-border" />
      </div>
      <section className="space-y-2">
        <h2 className="font-semibold">Đã có mã mời?</h2>
        <JoinByCodeForm />
      </section>
    </Shell>
  );
}
