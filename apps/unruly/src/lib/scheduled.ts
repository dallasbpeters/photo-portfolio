import "server-only";
import { and, eq, lte } from "drizzle-orm";
import { db } from "@/db";
import { draft, user } from "@/db/schema";
import { toDraft } from "@/lib/data";
import { announce } from "@/lib/draftEvents";
import { readPost, zernioReady } from "@/lib/zernio";

/** How long after its time a scheduled post is looked for: a minute. */
const GRACE_MS = 60_000;

/**
 * The author's scheduled posts whose time has come, read back from Zernio:
 * out (posted, with its link), or failed (back to a draft, with why).
 * Run when the Desk, the calendar or Published is opened, so what they
 * show is what happened; a post still on its way is left to the next look.
 */
export const settleScheduled = async (userId: string): Promise<void> => {
  if (!zernioReady()) {
    return;
  }
  const due = await db()
    .select()
    .from(draft)
    .where(
      and(
        eq(draft.userId, userId),
        eq(draft.status, "scheduled"),
        lte(draft.scheduledFor, new Date(Date.now() - GRACE_MS))
      )
    );
  if (due.length === 0) {
    return;
  }
  const [me] = await db()
    .select({ email: user.email, id: user.id, name: user.name })
    .from(user)
    .where(eq(user.id, userId));
  for (const row of due) {
    if (!row.providerPostId) {
      continue;
    }
    // biome-ignore lint/performance/noAwaitInLoops: a few, one at a time.
    const sent = await readPost(row.providerPostId).catch(() => null);
    if (!sent || sent.status === "scheduled" || sent.status === "pending") {
      continue;
    }
    const out = sent.status === "posted";
    const [saved] = await db()
      .update(draft)
      .set(
        out
          ? {
              postError: null,
              postedAt: row.scheduledFor ?? new Date(),
              postUrl: sent.postUrl ?? row.postUrl,
              status: "posted",
            }
          : {
              postError: sent.error,
              providerPostId: null,
              scheduledFor: null,
              status: "draft",
            }
      )
      .where(eq(draft.id, row.id))
      .returning();
    if (out && saved && me) {
      await announce(me, "scheduled", toDraft(saved));
    }
  }
};
