import { Desk } from "@/components/Desk";
import { myOpenDraftFor, myProfile } from "@/lib/data";
import { findStory } from "@/stories/load";

export default async function StoryDeskPage({
  params,
}: {
  params: Promise<{ storyId: string }>;
}) {
  const { storyId } = await params;
  const id = decodeURIComponent(storyId);
  const [story, draft, profile] = await Promise.all([
    findStory(id),
    myOpenDraftFor(id),
    myProfile(),
  ]);
  return <Desk draft={draft} profile={profile} story={story} />;
}
