import { requireUser, withErrors } from "@/lib/authz";
import { listThreads } from "@/lib/messages";

/** Hộp thư của tôi (chỉ cuộc trò chuyện có tôi). */
export const GET = withErrors(async () => {
  const me = await requireUser();
  return Response.json({ threads: await listThreads(me.id) }, { headers: { "Cache-Control": "no-store" } });
});
