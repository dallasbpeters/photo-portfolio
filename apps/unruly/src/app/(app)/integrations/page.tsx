import { and, eq, gt, max } from "drizzle-orm";
import { ClaudeCard } from "@/components/connector/ClaudeCard";
import {
  Integrations,
  type Section,
} from "@/components/integrations/Integrations";
import {
  connectedWhere,
  slackApp,
  teamOnly,
  userOnly,
} from "@/components/integrations/load";
import { db } from "@/db";
import { oauthClient, oauthToken } from "@/db/schema";
import { mcpUrl } from "@/lib/oauth";
import { requireTeam } from "@/lib/team";

/** Each app (a Claude) still signed in to this person's account. */
const connectedApps = async (userId: string) => {
  const rows = await db()
    .select({
      clientId: oauthClient.id,
      lastUsedAt: max(oauthToken.lastUsedAt),
      name: oauthClient.name,
    })
    .from(oauthToken)
    .innerJoin(oauthClient, eq(oauthClient.id, oauthToken.clientId))
    .where(
      and(eq(oauthToken.userId, userId), gt(oauthToken.expiresAt, new Date()))
    )
    .groupBy(oauthClient.id);
  return rows.map((r) => ({
    clientId: r.clientId,
    lastUsedAt: r.lastUsedAt?.toISOString() ?? null,
    name: r.name,
  }));
};

/**
 * A person's own integrations, told about their own posts. A team's owner
 * also sets the team's, told about what every member does.
 */
export default async function IntegrationsPage({
  searchParams,
}: {
  searchParams: Promise<{ slack?: string }>;
}) {
  const { me, owner, team } = await requireTeam();
  const [{ slack: slackResult }, mine, ours, slack, apps] = await Promise.all([
    searchParams,
    connectedWhere(userOnly(me.id)),
    owner ? connectedWhere(teamOnly(team.id)) : Promise.resolve([]),
    slackApp(team.id),
    connectedApps(me.id),
  ]);
  const sections: Section[] = [
    {
      connected: mine,
      hint: "Only your own posts. Only you see these.",
      scope: "me",
      title: "Mine",
    },
  ];
  if (owner) {
    sections.push({
      connected: ours,
      hint: `Every member of ${team.name}: their posts, and people who join. Only you, the owner, can change these.`,
      scope: "team",
      title: team.name,
    });
  }
  return (
    <Integrations
      before={<ClaudeCard apps={apps} url={mcpUrl()} />}
      lede="Connect Claude to write with you, and tell your other tools what happens here."
      sections={sections}
      slack={slack}
      slackResult={slackResult ?? null}
    />
  );
}
