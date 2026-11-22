import { DraftingStage } from "./stages/DraftingStage";
import { FullTextStage } from "./stages/FullTextStage";
import { IngestionStage } from "./stages/IngestionStage";
import { ResultsStage } from "./stages/ResultsStage";
import { ScreeningStage } from "./stages/ScreeningStage";
import type { StudyState, UpdateStudy } from "./stages/useStudy";

/** The working surface of one study stage, by its index in `stages`. */
export function ResearchStage({
  project,
  stage,
  state,
  update,
}: {
  project: string;
  stage: number;
  state: StudyState;
  update: UpdateStudy;
}) {
  const props = { project, state, update };
  switch (stage) {
    case 0:
      return <IngestionStage state={state} update={update} />;
    case 1:
      return <ResultsStage {...props} />;
    case 2:
      return <ScreeningStage {...props} />;
    case 3:
      return <FullTextStage {...props} />;
    default:
      return <DraftingStage {...props} />;
  }
}
