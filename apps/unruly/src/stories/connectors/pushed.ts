import "server-only";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { pushedStory } from "@/db/schema";
import { storiesFrom } from "../model";
import type { StoryConnector } from "./types";

/**
 * Stories another system pushed to the team's webhook
 * (app/api/stories/webhook), kept in the app's own database: the team's
 * own, newest first, 200 at most. Set up once the team has a secret.
 */
export const LIMIT = 200;

export const pushedConnector: StoryConnector = {
  configured: (config) => Boolean(config.teamId && config.inboundSecret),
  key: "webhook",
  load: async (config) => {
    if (!config.teamId) {
      return [];
    }
    const rows = await db()
      .select({ raw: pushedStory.raw })
      .from(pushedStory)
      .where(eq(pushedStory.teamId, config.teamId))
      .orderBy(desc(pushedStory.receivedAt))
      .limit(LIMIT);
    // Newest published first, whatever order they were sent in: a backlog
    // sent in batches arrives newest batch first or last.
    return storiesFrom(rows.map((r) => r.raw)).sort((a, b) =>
      b.publishedAt.localeCompare(a.publishedAt)
    );
  },
  name: "stories sent to the webhook",
};
