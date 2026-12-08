import "server-only";
import { and, desc, eq, inArray, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { pushedStory } from "@/db/schema";
import { storyFrom } from "./model";
import { idsToDelete, itemsOf, MAX_ITEMS } from "./pushBody";

/**
 * What the webhook does with a body, for the team whose secret it carried:
 * keep each story it can read (one with a title), as it was sent, by its
 * id — sending the same id again adds to it. `{ "delete": [ids] }` takes
 * stories out. Only each team's newest KEEP stay.
 */

export const KEEP = 1000;

export interface PushResult {
  deleted: number;
  /** Items without a title, which can't be a story. */
  skipped: number;
  stored: number;
}

export const pushStories = async (
  teamId: string,
  body: unknown
): Promise<PushResult> => {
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
      .values(
        [...rows].map(([id, raw]) => ({ id, raw, receivedAt: now, teamId }))
      )
      .onConflictDoUpdate({
        // A later push adds to what the story had (a briefing sent after
        // the article keeps the article's fields and adds its own).
        set: { raw: sql`${pushedStory.raw} || excluded.raw`, receivedAt: now },
        target: [pushedStory.teamId, pushedStory.id],
      });
  }
  const gone = idsToDelete(body);
  const deleted = gone.length
    ? (
        await db()
          .delete(pushedStory)
          .where(
            and(eq(pushedStory.teamId, teamId), inArray(pushedStory.id, gone))
          )
          .returning({ id: pushedStory.id })
      ).length
    : 0;
  await prune(teamId);
  return { deleted, skipped, stored: rows.size };
};

/** Drops the team's stories older than its newest KEEP. */
const prune = async (teamId: string) => {
  const [edge] = await db()
    .select({ at: pushedStory.receivedAt })
    .from(pushedStory)
    .where(eq(pushedStory.teamId, teamId))
    .orderBy(desc(pushedStory.receivedAt))
    .offset(KEEP - 1)
    .limit(1);
  if (edge) {
    await db()
      .delete(pushedStory)
      .where(
        and(eq(pushedStory.teamId, teamId), lt(pushedStory.receivedAt, edge.at))
      );
  }
};

export const pushedSummary = async (teamId: string) => {
  const [row] = await db()
    .select({
      count: sql<number>`count(*)::int`,
      last: sql<Date | null>`max(${pushedStory.receivedAt})`,
    })
    .from(pushedStory)
    .where(eq(pushedStory.teamId, teamId));
  return {
    count: row?.count ?? 0,
    last: row?.last ? new Date(row.last).toISOString() : null,
  };
};

export const clearPushed = async (teamId: string) => {
  await db().delete(pushedStory).where(eq(pushedStory.teamId, teamId));
};
