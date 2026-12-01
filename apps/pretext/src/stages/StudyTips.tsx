import Alert02Icon from "@hugeicons-pro/core-stroke-sharp/Alert02Icon";
import BulbIcon from "@hugeicons-pro/core-stroke-sharp/BulbIcon";
import Cancel01Icon from "@hugeicons-pro/core-stroke-sharp/Cancel01Icon";
import { type ReactNode, useState } from "react";
import { Button } from "../kit/Button";
import { Card } from "../kit/Card";
import { chapters } from "../shell/manualChapters";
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
      body: "If Pretext can't find study objectives in your protocol, it says so in Study Context, and you can't complete Project setup until you add at least one primary objective to the study digest (choose Add objectives). Pretext never infers objectives from your results tables, so add them yourself.",
      title: "Study objectives",
    },
  ],
  1: [
    {
      body: "Select a table or figure and check it against the source. Exclude it if it doesn't belong in the study.",
      title: "Review results",
    },
    {
      body: "Generate findings, then approve or reject each one. Deciding on a finding marks its result reviewed.",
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

const TIP_COUNT = 4;
const WATCH_COUNT = 3;

function GuidanceColumn({
  entries,
  icon,
  kind,
  label,
}: {
  entries: StudyTip[];
  icon: typeof BulbIcon;
  kind: "tip" | "watch";
  label: string;
}) {
  return (
    <section className="stage-guidance__column" data-kind={kind}>
      <p className="stage-guidance__label">
        <Glyph icon={icon} />
        {label}
      </p>
      <ul className="stage-guidance__list">
        {entries.map((entry) => (
          <li key={`${entry.title}-${entry.body.slice(0, 24)}`}>
            <Card
              className="stage-guidance__entry"
              title={entry.title}
              variant={
                kind === "tip" ? "border-left-primary" : "border-left-warning"
              }
            >
              {entry.body}
            </Card>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Tips and Watch out, side by side, from the stage's chapter of the user
 * manual. The manual's own order puts the most useful entries first.
 */
export function StageGuidance({ chapterId }: { chapterId: string }) {
  const chapter = chapters.find((c) => c.id === chapterId);
  const section = (title: string) =>
    chapter?.sections.find((s) => s.title === title)?.entries ?? [];
  return (
    <div className="stage-guidance">
      <GuidanceColumn
        entries={section("Tips").slice(0, TIP_COUNT)}
        icon={BulbIcon}
        kind="tip"
        label="Tips"
      />
      <GuidanceColumn
        entries={section("Watch out").slice(0, WATCH_COUNT)}
        icon={Alert02Icon}
        kind="watch"
        label="Watch out"
      />
    </div>
  );
}

export const hasGuidance = (chapterId: string) =>
  chapters.some((c) => c.id === chapterId);

const DISMISSED_KEY = "pretext-dismissed-tips";

function dismissedTips(): string[] {
  try {
    return JSON.parse(localStorage.getItem(DISMISSED_KEY) ?? "[]") as string[];
  } catch {
    return [];
  }
}

/**
 * One short tip, shown where the thing it describes happens, until it is
 * dismissed. Dismissal is remembered (here in the browser; in the product,
 * against the account, with a way to show tips again).
 */
export function StageTip({
  children,
  id,
}: {
  children: ReactNode;
  id: string;
}) {
  const [hidden, setHidden] = useState(() => dismissedTips().includes(id));
  if (hidden) {
    return null;
  }
  return (
    <Card className="stage-tip" role="note" variant="border-left-primary">
      <div className="stage-tip__row">
        <Glyph className="stage-tip__icon" icon={BulbIcon} />
        <p className="stage-tip__text">{children}</p>
        <Button
          aria-label="Dismiss tip"
          leadingIcon={<Glyph icon={Cancel01Icon} />}
          onClick={() => {
            try {
              localStorage.setItem(
                DISMISSED_KEY,
                JSON.stringify([...new Set([...dismissedTips(), id])])
              );
            } catch {
              // Private mode: the tip is hidden for this visit only.
            }
            setHidden(true);
          }}
          variant="no-border-text"
        />
      </div>
    </Card>
  );
}
