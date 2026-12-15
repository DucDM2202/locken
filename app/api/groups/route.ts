import { requireUser, withErrors } from "@/lib/authz";
import { createGroup } from "@/lib/groups";

export const POST = withErrors(async (req: Request) => {
  const me = await requireUser();
  const body = (await req.json().catch(() => ({}))) as { name?: string };
  const group = await createGroup(me.id, String(body.name ?? ""));
  return Response.json(group, { status: 201 });
});
