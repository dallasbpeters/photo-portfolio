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
import { requireTeam } from "@/lib/team";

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
  const [{ slack: slackResult }, mine, ours, slack] = await Promise.all([
    searchParams,
    connectedWhere(userOnly(me.id)),
    owner ? connectedWhere(teamOnly(team.id)) : Promise.resolve([]),
    slackApp(),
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
      lede="Tell your other tools what happens here."
      sections={sections}
      slack={slack}
      slackResult={slackResult ?? null}
    />
  );
}
