import { ProfileForm } from "@/components/groups/forms";
import { Shell } from "@/components/shell";
import { requirePageUser } from "@/lib/authz";
import { getUserGroups } from "@/lib/queries";

export default async function OnboardingPage({ searchParams }: PageProps<"/onboarding">) {
  const me = await requirePageUser("/onboarding");
  const { next } = await searchParams;
  const safe = typeof next === "string" && next.startsWith("/") && !next.startsWith("//") ? next : undefined;
  const groups = await getUserGroups(me.id);
  const dest = safe ?? (groups.length ? "/camera" : "/groups/new");

  return (
    <Shell title="Chào bạn 👋">
      <p className="mb-6 text-muted-foreground">
        Cả nhóm sẽ thấy tên này dưới mỗi ảnh check-in của bạn.
      </p>
      <ProfileForm defaultName={me.name} next={dest} submitLabel="Tiếp tục" />
    </Shell>
  );
}
