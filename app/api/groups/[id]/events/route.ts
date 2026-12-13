import { assertGroupMember, requireUser, withErrors } from "@/lib/authz";
import { bus, groupChannel, type AppEvent } from "@/lib/events";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Server-Sent Events: ảnh và emoji mới của nhóm. */
export const GET = withErrors(
  async (req: Request, ctx: RouteContext<"/api/groups/[id]/events">) => {
    const me = await requireUser();
    const { id } = await ctx.params;
    await assertGroupMember(me.id, id);

    const encoder = new TextEncoder();
    const channel = groupChannel(id);
    let cleanup = () => {};

    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        let closed = false;
        const send = (chunk: string) => {
          if (closed) return;
          try {
            controller.enqueue(encoder.encode(chunk));
          } catch {
            cleanup();
          }
        };
        const onEvent = (e: AppEvent) => send(`event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`);
        const heartbeat = setInterval(() => send(`: ping\n\n`), 25_000);

        cleanup = () => {
          if (closed) return;
          closed = true;
          clearInterval(heartbeat);
          bus.off(channel, onEvent);
          try {
            controller.close();
          } catch {}
        };

        bus.on(channel, onEvent);
        req.signal.addEventListener("abort", cleanup);
        send(`retry: 3000\nevent: ready\ndata: {}\n\n`);
      },
      cancel() {
        cleanup();
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      },
    });
  },
);
