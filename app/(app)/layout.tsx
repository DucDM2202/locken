import { redirect } from "next/navigation";
import { TabBar } from "@/components/tab-bar";
import { requirePageUser } from "@/lib/authz";
import { getUserGroups } from "@/lib/queries";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const me = await requirePageUser();
  const groups = await getUserGroups(me.id);
  if (groups.length === 0) redirect("/groups/new");

  return (
    <>
      <div className="flex flex-1 flex-col pb-[calc(4rem+env(safe-area-inset-bottom))]">{children}</div>
      <TabBar />
    </>
  );
}
