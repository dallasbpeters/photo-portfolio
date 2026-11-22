import BulbIcon from "@hugeicons-pro/core-stroke-sharp/BulbIcon";
import { Card } from "../kit/Card";
import { Glyph } from "./Glyph";
import "./StudyTips.css";

export interface StudyTip {
  body: string;
  title: string;
}

/**
 * The tips shown inside a stage's Instructions, by stage index. A stage
 * without tips shows its one-line instruction instead.
 */
export const STAGE_TIPS: Partial<Record<number, StudyTip[]>> = {
  0: [
    {
      body: "Give Pretext the most comprehensive Study Context available. If you have a protocol or research proposal, upload it. If not, use the Describe form and fill in as many fields as you can, not just the required primary objective. Findings and interpretations are only as specific and accurate as the context behind them.",
      title: "Study Context",
    },
    {
      body: "Pretext works best with results as text and tables. If a figure is a graph or chart drawn from a table, upload the table too, so findings come from the exact numbers rather than from the image.",
      title: "Study Results",
    },
    {
      body: "You don't have to review the study digest Pretext produces from your protocol, but a quick skim is worth it. Later stages work from the digest, not from re-reading your protocol, so check that the objectives and primary endpoint are right and edit anything missing or wrong. Your edits are saved over the digest.",
      title: "Study digest",
    },
    {
      body: "If Pretext can't find study objectives in your protocol, it says so in Study Context, and you can't complete Data Ingestion until you add at least one primary objective to the study digest (choose Add objectives). Pretext never infers objectives from your results tables, so add them yourself.",
      title: "Study objectives",
    },
  ],
  1: [
    {
      body: "Select a table or figure, check it against the source, then mark it reviewed or exclude it.",
      title: "Review results",
    },
    {
      body: "Generate findings from reviewed results. Edit and approve the findings you want to take into Evidence Screening.",
      title: "Approve findings",
    },
  ],
};

/** "Tips", then the stage's tips two across. */
export function StudyTips({ tips }: { tips: StudyTip[] }) {
  return (
    <div className="study-tips">
      <p className="study-tips__label">
        <Glyph className="study-tips__icon" icon={BulbIcon} />
        Tips
      </p>
      <ul className="study-tips__grid">
        {tips.map((tip) => (
          <li key={tip.title}>
            <Card className="study-tips__tip" title={tip.title}>
              <p className="study-tips__body">{tip.body}</p>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}
