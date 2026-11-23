import ArrowDown01Icon from "@hugeicons-pro/core-stroke-sharp/ArrowDown01Icon";
import BookOpen01Icon from "@hugeicons-pro/core-stroke-sharp/BookOpen01Icon";
import { useState } from "react";
import { Link } from "../kit/Link";
import { chapters } from "../shell/manualChapters";
import { Glyph } from "./Glyph";
import "./StageSteps.css";

/**
 * How a stage goes, as steps along one line that runs forward to an arrow:
 * the stage's first few "How to" entries from the user manual, each a
 * short name and its first sentence. It folds to the line and the names,
 * by choice (remembered) or by itself while the page is scrolled.
 */

const STEP_COUNT = 5;
const KEY = "pretext-steps-open";
const FIRST_SENTENCE = /^(.+?[.!?])(\s|$)/;

export interface StageStep {
  note: string;
  title: string;
}

/** The stage's steps: distinct "How to" entries, in the manual's order. */
export const stepsFor = (chapterId: string): StageStep[] => {
  const chapter = chapters.find((c) => c.id === chapterId);
  const howTo =
    chapter?.sections.find((s) => s.title === "How to")?.entries ?? [];
  const seen = new Set<string>();
  const steps: StageStep[] = [];
  for (const entry of howTo) {
    if (seen.has(entry.title)) {
      continue;
    }
    seen.add(entry.title);
    steps.push({
      note: FIRST_SENTENCE.exec(entry.body)?.[1] ?? entry.body,
      title: entry.title,
    });
    if (steps.length === STEP_COUNT) {
      break;
    }
  }
  return steps;
};

const readOpen = () => {
  try {
    return localStorage.getItem(KEY) !== "false";
  } catch {
    return true;
  }
};

export function StageSteps({
  chapterId,
  contracted,
}: {
  chapterId: string;
  /** The page is scrolled: the notes give way to the content. */
  contracted: boolean;
}) {
  const steps = stepsFor(chapterId);
  const [open, setOpen] = useState(readOpen);
  if (steps.length === 0) {
    return null;
  }
  const toggle = () => {
    setOpen(!open);
    try {
      localStorage.setItem(KEY, String(!open));
    } catch {
      // Storage refused: the choice lasts for this page.
    }
  };
  const showNotes = open && !contracted;
  return (
    <section
      aria-label="How this stage works"
      className="stage-steps"
      data-notes={showNotes ? "" : undefined}
    >
      <ol className="stage-steps__list">
        {steps.map((step, i) => (
          <li className="stage-steps__step" key={step.title}>
            <span aria-hidden="true" className="stage-steps__dot">
              {i + 1}
            </span>
            <span className="stage-steps__title">{step.title}</span>
            {showNotes ? (
              <span className="stage-steps__note">{step.note}</span>
            ) : null}
          </li>
        ))}
      </ol>
      <div className="stage-steps__tools">
        {showNotes ? (
          <Link className="stage-steps__manual" href={`#/help/${chapterId}`}>
            <Glyph icon={BookOpen01Icon} />
            The user manual
          </Link>
        ) : null}
        <button
          aria-expanded={open}
          aria-label={open ? "Hide the step notes" : "Show the step notes"}
          className="stage-steps__toggle"
          onClick={toggle}
          type="button"
        >
          <Glyph icon={ArrowDown01Icon} />
        </button>
      </div>
    </section>
  );
}
