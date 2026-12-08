import { feedStatus } from "@/app/feed-actions";
import { FeedAdmin } from "@/components/feed/FeedAdmin";
import { baseURL } from "@/lib/auth";
import { teamFieldStates } from "@/lib/settings";
import { requireOwner } from "@/lib/team";

/** Where the team's Wire stories come from, for its owner to set up. */
export default async function FeedPage() {
  const { team } = await requireOwner();
  const [fields, status] = await Promise.all([
    teamFieldStates(team.id),
    feedStatus(),
  ]);
  return (
    <FeedAdmin
      endpoint={`${baseURL()}/api/stories/webhook`}
      fields={fields}
      status={status}
    />
  );
}
