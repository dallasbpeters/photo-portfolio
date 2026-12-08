import "server-only";
import { desc, inArray, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { pushedStory } from "@/db/schema";
import { storyFrom } from "./model";
import { idsToDelete, itemsOf, MAX_ITEMS } from "./pushBody";

/**
 * What the webhook does with a body: keep each story it can read (one with
 * a title), as it was sent, by its id — sending the same id again replaces
 * it. `{ "delete": [ids] }` takes stories out. Only the newest KEEP stay.
 */

export const KEEP = 1000;

export interface PushResult {
  deleted: number;
  /** Items without a title, which can't be a story. */
  skipped: number;
  stored: number;
}

export const pushStories = async (body: unknown): Promise<PushResult> => {
  const items = itemsOf(body);
  if (items.length > MAX_ITEMS) {
    throw new Error(`Send ${MAX_ITEMS} stories or fewer at a time.`);
  }
  const rows = new Map<string, unknown>();
  let skipped = 0;
  for (const raw of items) {
    const story = storyFrom(raw);
    if (story) {
      rows.set(story.id, raw);
    } else {
      skipped += 1;
    }
  }
  const now = new Date();
  if (rows.size) {
    await db()
      .insert(pushedStory)
      .values([...rows].map(([id, raw]) => ({ id, raw, receivedAt: now })))
      .onConflictDoUpdate({
        // A later push adds to what the story had (a draft written after
        // the briefing keeps the briefing's pile and comment).
        set: { raw: sql`${pushedStory.raw} || excluded.raw`, receivedAt: now },
        target: pushedStory.id,
      });
  }
  const gone = idsToDelete(body);
  const deleted = gone.length
    ? (
        await db()
          .delete(pushedStory)
          .where(inArray(pushedStory.id, gone))
          .returning({ id: pushedStory.id })
      ).length
    : 0;
  await prune();
  return { deleted, skipped, stored: rows.size };
};

/** Drops everything older than the newest KEEP stories. */
const prune = async () => {
  const [edge] = await db()
    .select({ at: pushedStory.receivedAt })
    .from(pushedStory)
    .orderBy(desc(pushedStory.receivedAt))
    .offset(KEEP - 1)
    .limit(1);
  if (edge) {
    await db().delete(pushedStory).where(lt(pushedStory.receivedAt, edge.at));
  }
};

export const pushedSummary = async () => {
  const [row] = await db()
    .select({
      count: sql<number>`count(*)::int`,
      last: sql<Date | null>`max(${pushedStory.receivedAt})`,
    })
    .from(pushedStory);
  return {
    count: row?.count ?? 0,
    last: row?.last ? new Date(row.last).toISOString() : null,
  };
};

export const clearPushed = async () => {
  await db().delete(pushedStory);
};
