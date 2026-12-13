import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { checkins, reactions } from "@/db/schema";
import { assertCanViewCheckin, HttpError, requireUser, withErrors } from "@/lib/authz";
import { publishToUserGroups } from "@/lib/events";
import { getReactionSummaries } from "@/lib/queries";
import { REACTION_EMOJIS } from "@/lib/skills";

/** Bấm emoji: chưa thả thì thả, đã thả thì bỏ. */
export const POST = withErrors(
  async (req: Request, ctx: RouteContext<"/api/checkins/[id]/reactions">) => {
    const me = await requireUser();
    const { id } = await ctx.params;
    await assertCanViewCheckin(me.id, id);

    const body = (await req.json().catch(() => ({}))) as { emoji?: string };
    const emoji = body.emoji ?? "";
    if (!(REACTION_EMOJIS as readonly string[]).includes(emoji)) {
      throw new HttpError(400, "Emoji không hợp lệ");
    }

    const where = and(
      eq(reactions.checkinId, id),
      eq(reactions.userId, me.id),
      eq(reactions.emoji, emoji),
    );
    const removed = await db.delete(reactions).where(where).returning();
    if (removed.length === 0) {
      await db.insert(reactions).values({ checkinId: id, userId: me.id, emoji }).onConflictDoNothing();
    }

    const [owner] = await db
      .select({ userId: checkins.userId })
      .from(checkins)
      .where(eq(checkins.id, id));
    if (owner) await publishToUserGroups(owner.userId, { type: "reaction", checkinId: id });

    const summary = await getReactionSummaries([id], me.id);
    return Response.json({ reactions: summary.get(id) ?? [] });
  },
);
