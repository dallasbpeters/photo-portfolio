import type { DraftView } from "./stages/DraftingPanels";
import { DraftingStage } from "./stages/DraftingStage";
import type { ReviewItem } from "./stages/FullTextLibrary";
import { FullTextStage } from "./stages/FullTextStage";
import { IngestionStage } from "./stages/IngestionStage";
import type { StudyState, UpdateStudy } from "./stages/useStudy";

/** The working surface of one study stage, by its index in `stages`. */
export function ResearchStage({
  draftView,
  onDraftView,
  onReviewItem,
  reviewItem,
  project,
  stage,
  state,
  update,
}: {
  draftView: DraftView;
  onDraftView: (view: DraftView) => void;
  onReviewItem: (item: ReviewItem) => void;
  reviewItem: ReviewItem;
  project: string;
  stage: number;
  state: StudyState;
  update: UpdateStudy;
}) {
  const props = { project, state, update };
  switch (stage) {
    case 0:
      return <IngestionStage project={project} state={state} update={update} />;
    case 3:
      return (
        <FullTextStage
          {...props}
          onReviewItem={onReviewItem}
          reviewItem={reviewItem}
        />
      );
    default:
      return <DraftingStage {...props} onView={onDraftView} view={draftView} />;
  }
}
