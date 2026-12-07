import { desc } from "drizzle-orm";
import { feedStatus } from "@/app/feed-actions";
import { FeedAdmin } from "@/components/feed/FeedAdmin";
import { db } from "@/db";
import { webhook } from "@/db/schema";
import { baseURL, requireAdmin } from "@/lib/auth";
import { fieldStates } from "@/lib/settings";

/** Where the Wire's stories come from, for an admin to set up. */
export default async function FeedPage() {
  await requireAdmin();
  const [fields, hooks, status] = await Promise.all([
    fieldStates(),
    db().select().from(webhook).orderBy(desc(webhook.createdAt)),
    feedStatus(),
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
      status={status}
    />
  );
}
