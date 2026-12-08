import { feedStatus } from "@/app/feed-actions";
import { FeedAdmin } from "@/components/feed/FeedAdmin";
import { baseURL, requireAdmin } from "@/lib/auth";
import { fieldStates } from "@/lib/settings";

/** Where the Wire's stories come from, for an admin to set up. */
export default async function FeedPage() {
  await requireAdmin();
  const [fields, status] = await Promise.all([fieldStates(), feedStatus()]);
  return (
    <FeedAdmin
      endpoint={`${baseURL()}/api/stories/webhook`}
      fields={fields}
      status={status}
    />
  );
}
