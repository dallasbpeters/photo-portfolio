import InformationCircleIcon from "@hugeicons-pro/core-stroke-sharp/InformationCircleIcon";
import Tick02Icon from "@hugeicons-pro/core-stroke-sharp/Tick02Icon";
import { type ReactNode, useState } from "react";
import { Button } from "../kit/Button";
import { Textarea } from "../kit/Textarea";
import { Tooltip } from "../kit/Tooltip";
import { go, projectPath, stages } from "../navigation";
import { Glyph } from "./Glyph";
import { IntakeDrop, type Sorted } from "./IntakeDrop";
import type { FileCategory, StudyFile } from "./studyData";
import type { StudyState, UpdateStudy } from "./useStudy";
import "./IngestionGuide.css";

/**
 * Project setup as a guide: one step open at a time, so what to do next is
 * never in doubt. Done steps fold to a tick and what they hold, with a way
 * back; later steps wait, faint, below. Help is a short line and an info
 * icon, not paragraphs: the people here know their studies.
 */

interface GuideStep {
  /** For file steps: the sections its files belong to. */
  categories?: FileCategory[];
  id: string;
  /** The longer help, behind the info icon. */
  info: string;
  /** One line under the title. */
  lead: string;
  optional?: boolean;
  short: string;
  title: string;
}

const STEPS: GuideStep[] = [
  {
    categories: ["results"],
    id: "results",
    info: "Word or RTF tables are best: findings come from the exact numbers. If a figure is drawn from a table, upload the table too.",
    lead: "The analysed tables and figures the manuscript reports.",
    short: "Study results",
    title: "Add the study results",
  },
  {
    categories: ["context"],
    id: "context",
    info: "A protocol or synopsis tells Pretext what the study set out to measure, so it can tell a primary result from an exploratory one.",
    lead: "The protocol, or a synopsis of its objectives and design.",
    short: "Study context",
    title: "Add the study context",
  },
  {
    categories: ["sap", "supplemental"],
    id: "extras",
    info: "A statistical analysis plan settles which tests and populations count; supplemental files (lab notebooks, appendices) fill gaps.",
    lead: "A statistical analysis plan helps Pretext write your Methods and check results against the planned analyses. Supplemental files fill gaps.",
    optional: true,
    short: "Optional documents",
    title: "Add anything else that helps",
  },
  {
    id: "notes",
    info: "For example: which population is primary, units to report in, a table to treat as exploratory.",
    lead: "Anything the reading and the drafting should keep in mind.",
    optional: true,
    short: "Notes",
    title: "Tell Pretext what it should know",
  },
];

const filesOf = (state: StudyState, step: GuideStep): StudyFile[] =>
  state.files.filter(
    (f) => step.categories?.includes(f.category) && f.status !== "error"
  );

const skipped = (state: StudyState, step: GuideStep) =>
  (state.skippedSteps ?? []).includes(step.id);

const isDone = (state: StudyState, step: GuideStep) => {
  if (step.categories) {
    return filesOf(state, step).length > 0 || skipped(state, step);
  }
  return state.notes.trim().length > 0 || skipped(state, step);
};

const summaryOf = (state: StudyState, step: GuideStep) => {
  if (skipped(state, step)) {
    return "Skipped";
  }
  if (!step.categories) {
    return state.notes.trim();
  }
  const n = filesOf(state, step).length;
  return `${n} ${n === 1 ? "file" : "files"}`;
};

function Info({ text }: { text: string }) {
  return (
    <Tooltip content={text}>
      <button aria-label={text} className="guide__info" type="button">
        <Glyph icon={InformationCircleIcon} />
      </button>
    </Tooltip>
  );
}

function NotesStep({
  actions,
  onDone,
  state,
  update,
}: {
  /** Skip or Done, in the same row as Save. */
  actions: ReactNode;
  onDone: () => void;
  state: StudyState;
  update: UpdateStudy;
}) {
  const [draft, setDraft] = useState(state.notes);
  return (
    <div className="guide__notes">
      <Textarea
        label="Notes for Pretext"
        onValueChange={setDraft}
        placeholder="e.g. Report IC50 values in nM throughout; ITT is the primary population."
        rows={3}
        value={draft}
      />
      <div className="guide__actions">
        {actions}
        <Button
          disabled={!draft.trim()}
          onClick={() => {
            update((s) => ({ ...s, notes: draft.trim() }));
            onDone();
          }}
          variant="ghost"
        >
          Save notes
        </Button>
      </div>
    </div>
  );
}

export function IngestionGuide({
  onAdd,
  project,
  state,
  update,
}: {
  onAdd: (files: Sorted[]) => void;
  project: string;
  state: StudyState;
  update: UpdateStudy;
}) {
  // A done step opened again with Change.
  const [editing, setEditing] = useState<string | null>(null);
  const current =
    STEPS.find((s) => s.id === editing) ?? STEPS.find((s) => !isDone(state, s));
  const at = current ? STEPS.indexOf(current) : STEPS.length;
  const skip = (step: GuideStep) => {
    update((s) => ({
      ...s,
      skippedSteps: [...new Set([...(s.skippedSteps ?? []), step.id])],
    }));
    setEditing(null);
  };
  const reopen = (step: GuideStep) => {
    update((s) => ({
      ...s,
      skippedSteps: (s.skippedSteps ?? []).filter((id) => id !== step.id),
    }));
    setEditing(step.id);
  };

  // Done (when changing a step) and Skip (for an optional one): in the
  // step's own row of actions, beside Clear and Add, not a row of their own.
  const stepActions = (step: GuideStep) => (
    <>
      {editing ? (
        <Button onClick={() => setEditing(null)} variant="no-border-text">
          Done
        </Button>
      ) : null}
      {step.optional && !editing ? (
        <Button onClick={() => skip(step)} variant="no-border-text">
          Skip for now
        </Button>
      ) : null}
    </>
  );

  return (
    <section aria-label="Set up the study" className="guide">
      <ol className="guide__steps">
        {STEPS.map((step, i) => {
          const open = step === current;
          const done = !open && isDone(state, step);
          if (done) {
            return (
              <li className="guide__step" data-state="done" key={step.id}>
                <span aria-hidden="true" className="guide__mark">
                  <Glyph icon={Tick02Icon} />
                </span>
                <span className="guide__line">
                  <strong>{step.short}</strong>
                  <span className="guide__summary">
                    {summaryOf(state, step)}
                  </span>
                </span>
                <Button onClick={() => reopen(step)} variant="no-border-text">
                  Change
                </Button>
              </li>
            );
          }
          if (!open) {
            return (
              <li className="guide__step" data-state="later" key={step.id}>
                <span aria-hidden="true" className="guide__mark">
                  {i + 1}
                </span>
                <span className="guide__line">
                  {step.short}
                  {step.optional ? (
                    <span className="guide__optional">Optional</span>
                  ) : null}
                </span>
              </li>
            );
          }
          return (
            <li className="guide__step" data-state="open" key={step.id}>
              <span aria-hidden="true" className="guide__mark">
                {i + 1}
              </span>
              <div className="guide__open">
                <p className="guide__count">
                  Step {i + 1} of {STEPS.length}
                  {step.optional ? " · Optional" : ""}
                </p>
                <h2 className="guide__title">
                  {step.title}
                  <Info text={step.info} />
                </h2>
                <p className="guide__lead">{step.lead}</p>
                {step.categories ? (
                  <IntakeDrop
                    actions={stepActions(step)}
                    framed={false}
                    onAdd={(sorted) => {
                      onAdd(sorted);
                      setEditing(null);
                    }}
                    prompt={`Drop the ${step.short.toLowerCase()} here, or click to choose`}
                  />
                ) : (
                  <NotesStep
                    actions={stepActions(step)}
                    onDone={() => setEditing(null)}
                    state={state}
                    update={update}
                  />
                )}
              </div>
            </li>
          );
        })}
        {at === STEPS.length ? (
          <li className="guide__step" data-state="ready">
            <span aria-hidden="true" className="guide__mark">
              <Glyph icon={Tick02Icon} />
            </span>
            <div className="guide__open">
              <h2 className="guide__title">The study is set up</h2>
              <p className="guide__lead">
                Next, {stages[1][0]}: check what Pretext read from your tables,
                and agree the key findings.
              </p>
              <div className="guide__actions">
                <Button
                  onClick={() => go(projectPath(project, stages[1][2]))}
                  variant="ghost"
                >
                  Go to {stages[1][0]}
                </Button>
              </div>
            </div>
          </li>
        ) : null}
      </ol>
    </section>
  );
}
