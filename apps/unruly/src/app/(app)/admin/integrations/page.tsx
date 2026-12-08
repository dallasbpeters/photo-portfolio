import { desc } from "drizzle-orm";
import { Integrations } from "@/components/integrations/Integrations";
import { db } from "@/db";
import { webhook } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { appOrigin } from "@/lib/email";
import { fieldStates, slackAppConfig } from "@/lib/settings";
import { callbackUrl, manifestUrl } from "@/lib/slackApp";

/** Slack, Teams and webhooks: where the app tells other tools what happens. */
export default async function IntegrationsPage({
  searchParams,
}: {
  searchParams: Promise<{ slack?: string }>;
}) {
  await requireAdmin();
  const [{ slack: slackResult }, config, states] = await Promise.all([
    searchParams,
    slackAppConfig(),
    fieldStates(),
  ]);
  const origin = appOrigin();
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
      slack={{
        callbackUrl: callbackUrl(origin),
        from: states["slack.clientId"].from,
        hasSecret: Boolean(config.clientSecret),
        manifestUrl: manifestUrl(origin),
        ready: Boolean(config.clientId && config.clientSecret),
      }}
      slackResult={slackResult ?? null}
    />
  );
}
