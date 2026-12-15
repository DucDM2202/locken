import { requireUser, withErrors } from "@/lib/authz";
import { joinGroupByCode } from "@/lib/groups";

export const POST = withErrors(async (req: Request) => {
  const me = await requireUser();
  const body = (await req.json().catch(() => ({}))) as { code?: string };
  const group = await joinGroupByCode(me.id, String(body.code ?? ""));
  return Response.json(group);
});
