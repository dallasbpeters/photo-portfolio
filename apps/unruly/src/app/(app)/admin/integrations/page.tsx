import { desc } from "drizzle-orm";
import { Integrations } from "@/components/integrations/Integrations";
import { db } from "@/db";
import { webhook } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";

/** Slack, Teams and webhooks: where the app tells other tools what happens. */
export default async function IntegrationsPage() {
  await requireAdmin();
  const rows = await db()
    .select()
    .from(webhook)
    .orderBy(desc(webhook.createdAt));
  return (
    <Integrations
      connected={rows.map((h) => ({
        active: h.active,
        events: h.events,
        id: h.id,
        kind: h.kind,
        lastAt: h.lastAt?.toISOString() ?? null,
        lastResult: h.lastResult,
        name: h.name,
        url: h.url,
      }))}
    />
  );
}
