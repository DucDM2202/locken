import { GroupPicker } from "@/components/group-picker";
import { Feed } from "@/components/feed/feed";
import { requirePageUser } from "@/lib/authz";
import { pickGroup } from "@/lib/current-group";
import { getGroupFeed, getUserGroups } from "@/lib/queries";

export default async function FeedPage({ searchParams }: PageProps<"/feed">) {
  const me = await requirePageUser("/feed");
  const groups = await getUserGroups(me.id);
  const group = await pickGroup(groups, (await searchParams).g);
  if (!group) return null; // layout đã chuyển người chưa có nhóm sang /groups/new

  // Chỉ chọn nhóm trong danh sách nhóm của user, nên đây đã là kiểm tra thành viên
  const initial = await getGroupFeed(group.id, me.id, { limit: 10 });

  return (
    <main className="mx-auto w-full max-w-md">
      <header className="pt-safe sticky top-0 z-30 bg-background/90 backdrop-blur-lg">
        <div className="flex h-14 items-center px-4">
          <GroupPicker groups={groups} currentId={group.id} />
        </div>
      </header>
      <Feed key={group.id} groupId={group.id} meId={me.id} initial={initial} />
    </main>
  );
}
