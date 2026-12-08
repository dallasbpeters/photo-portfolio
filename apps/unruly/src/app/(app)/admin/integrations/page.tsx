import { slackApp } from "@/components/integrations/load";
import { SlackAppAdmin } from "@/components/integrations/SlackAppAdmin";
import { requireAdmin } from "@/lib/auth";

/**
 * The Slack app, for admins: the one integration setting that is the
 * site's. Integrations themselves belong to each team and each person.
 */
export default async function SlackAppPage() {
  await requireAdmin();
  const app = await slackApp();
  return <SlackAppAdmin app={app} envSet={app.from === "env"} />;
}
