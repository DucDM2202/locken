import { Redirect } from "expo-router";
import { useSession } from "@/lib/session";

export default function Index() {
  const { me } = useSession();
  if (!me) return <Redirect href="/login" />;
  if (me.groups.length === 0) return <Redirect href="/groups/new" />;
  return <Redirect href="/camera" />;
}
