import { desc } from "drizzle-orm";
import { FeedAdmin } from "@/components/feed/FeedAdmin";
import { db } from "@/db";
import { webhook } from "@/db/schema";
import { baseURL, requireAdmin } from "@/lib/auth";
import { fieldStates } from "@/lib/settings";
import { loadBrief } from "@/stories/load";
import { pushedSummary } from "@/stories/push";

/** The story feed's settings and webhooks, for an admin to set up. */
export default async function FeedPage() {
  await requireAdmin();
  const [fields, pushed, hooks, brief] = await Promise.all([
    fieldStates(),
    pushedSummary(),
    db().select().from(webhook).orderBy(desc(webhook.createdAt)),
    loadBrief(),
  ]);
  return (
    <FeedAdmin
      endpoint={`${baseURL()}/api/stories/webhook`}
      fields={fields}
      hooks={hooks.map((h) => ({
        active: h.active,
        events: h.events,
        id: h.id,
        lastAt: h.lastAt?.toISOString() ?? null,
        lastResult: h.lastResult,
        url: h.url,
      }))}
      now={{
        count: brief.stories.length,
        error: brief.error,
        from: brief.from,
      }}
      pushed={pushed}
    />
  );
}
