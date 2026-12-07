import { notFound } from "next/navigation";
import { Desk } from "@/components/Desk";
import { myDraft, myProfile } from "@/lib/data";
import { findStory } from "@/stories/load";

/** One draft, in any state: the story it came from may have left the feed. */
export default async function DraftPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [draft, profile] = await Promise.all([myDraft(id), myProfile()]);
  if (!draft) {
    notFound();
  }
  return (
    <Desk
      draft={draft}
      profile={profile}
      story={await findStory(draft.storyId)}
    />
  );
}
