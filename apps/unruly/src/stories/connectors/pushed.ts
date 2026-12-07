import "server-only";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { pushedStory } from "@/db/schema";
import { storiesFrom } from "../model";
import type { StoryConnector } from "./types";

/**
 * Stories another system pushed to the app's webhook
 * (app/api/stories/webhook), kept in the app's own database: newest first,
 * 200 at most. Set up once the webhook has a secret.
 */
export const LIMIT = 200;

export const pushedConnector: StoryConnector = {
  configured: (config) => Boolean(config.inboundSecret),
  key: "webhook",
  load: async () => {
    const rows = await db()
      .select({ raw: pushedStory.raw })
      .from(pushedStory)
      .orderBy(desc(pushedStory.receivedAt))
      .limit(LIMIT);
    return storiesFrom(rows.map((r) => r.raw));
  },
  name: "stories sent to the webhook",
};
