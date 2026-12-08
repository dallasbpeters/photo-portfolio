import { Integrations } from "@/components/integrations/Integrations";
import {
  connectedWhere,
  SITE_ONLY,
  slackApp,
} from "@/components/integrations/load";
import { requireAdmin } from "@/lib/auth";

/**
 * The site's own integrations, for admins: told about everything that
 * happens on every team. Each person's and each team's are their own.
 */
export default async function SiteIntegrationsPage({
  searchParams,
}: {
  searchParams: Promise<{ slack?: string }>;
}) {
  await requireAdmin();
  const [{ slack: slackResult }, connected, slack] = await Promise.all([
    searchParams,
    connectedWhere(SITE_ONLY),
    slackApp(),
  ]);
  return (
    <Integrations
      lede="Tell your own tools what happens across the whole site, on every team. Shared by every admin."
      sections={[
        {
          connected,
          hint: "Every post and every person who joins, on every team.",
          scope: "site",
          title: "The whole site",
        },
      ]}
      slack={slack}
      slackResult={slackResult ?? null}
    />
  );
}
