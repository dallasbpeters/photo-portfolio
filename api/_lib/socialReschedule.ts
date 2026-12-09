import { and, eq } from "drizzle-orm";
import type { SocialPost } from "../../config/socialPost.js";
import type { getDb } from "./orm.js";
import { schema } from "./orm.js";
import { shown, zernioCall } from "./socialPosts.js";

/**
 * A scheduled post moved to a new time, as the calendar drags it: changed
 * in place at Zernio (PUT /posts/{id} with scheduledFor), nothing resent.
 * Only a post still scheduled moves, and only to a time ahead (a year at
 * most, as when scheduling).
 */

type Db = ReturnType<typeof getDb>;
interface Failure {
  error: string;
  status: number;
}

const MAX_AHEAD_MS = 365 * 24 * 60 * 60 * 1000;
/** Closer than this is too late to move to. */
const LEAD_MS = 2 * 60 * 1000;

const reason = (data: Record<string, unknown>): string | null => {
  const text = data.error ?? data.message;
  return typeof text === "string" && text ? text : null;
};

/** The new time, checked: a Date, or why it can't be used. */
export const rescheduleTime = (
  value: unknown,
  now = Date.now()
): Date | string => {
  if (typeof value !== "string" || Number.isNaN(Date.parse(value))) {
    return "That time can't be used.";
  }
  const at = new Date(value);
  if (at.getTime() < now + LEAD_MS) {
    return "Pick a time that hasn't passed.";
  }
  if (at.getTime() > now + MAX_AHEAD_MS) {
    return "Pick a time within a year.";
  }
  return at;
};

export const reschedulePost = async (
  db: Db,
  kitId: string,
  body: Record<string, unknown>,
  doFetch: typeof fetch = fetch
): Promise<Failure | { post: SocialPost }> => {
  const at = rescheduleTime(body.scheduledFor);
  if (typeof at === "string") {
    return { error: at, status: 400 };
  }
  if (typeof body.id !== "string") {
    return { error: "No such post", status: 404 };
  }
  const [row] = await db
    .select()
    .from(schema.socialPosts)
    .where(
      and(
        eq(schema.socialPosts.id, body.id),
        eq(schema.socialPosts.kitId, kitId)
      )
    )
    .limit(1);
  if (!row) {
    return { error: "No such post for this kit", status: 404 };
  }
  if (row.status !== "scheduled" || !row.providerId) {
    return { error: "Only a scheduled post can be moved", status: 409 };
  }
  const { data, ok } = await zernioCall(
    `/posts/${encodeURIComponent(row.providerId)}`,
    { body: { scheduledFor: at.toISOString() }, method: "PUT" },
    doFetch
  );
  if (!ok) {
    return { error: reason(data) ?? "Zernio could not move it", status: 502 };
  }
  const [saved] = await db
    .update(schema.socialPosts)
    .set({ scheduledFor: at, updatedAt: new Date() })
    .where(eq(schema.socialPosts.id, row.id))
    .returning();
  return { post: shown(saved ?? row) };
};
