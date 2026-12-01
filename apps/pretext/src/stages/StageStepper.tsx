import ArrowDown01Icon from "@hugeicons-pro/core-stroke-sharp/ArrowDown01Icon";
import ArrowLeft01Icon from "@hugeicons-pro/core-stroke-sharp/ArrowLeft01Icon";
import ArrowRight01Icon from "@hugeicons-pro/core-stroke-sharp/ArrowRight01Icon";
import ArrowUp01Icon from "@hugeicons-pro/core-stroke-sharp/ArrowUp01Icon";
import Tick02Icon from "@hugeicons-pro/core-stroke-sharp/Tick02Icon";
import Undo02Icon from "@hugeicons-pro/core-stroke-sharp/Undo02Icon";
import { type ReactNode, useState } from "react";
import { Avatar } from "../kit/Avatar";
import { Badge, type BadgeVariant } from "../kit/Badge";
import { Button } from "../kit/Button";
import { useToast } from "../kit/Toast";
import {
  type ProjectMember,
  projectMembers,
  projectPath,
  stages,
} from "../navigation";
import posthog from "../posthog";
import { initialsOf } from "../shell/profilePicture";
import { Glyph } from "./Glyph";
import {
  frontier,
  openIssues,
  reviewPapers,
  type StudyState,
  setDone,
  stageBlocker,
  stageDeliverable,
  type UpdateStudy,
} from "./useStudy";
import "./StageStepper.css";

const peopleLabel = (members: ProjectMember[]) =>
  members.map((m) => `${m.name} (${m.role})`).join(", ");

/** Other members on a stage: small avatars, as in the header (Vin #68). */
function StagePeople({ members }: { members: ProjectMember[] }) {
  if (!members.length) {
    return null;
  }
  return (
    <span
      className="stage-stepper__people"
      title={`Viewing now: ${peopleLabel(members)}`}
    >
      {members.map((m) => (
        <Avatar
          alt={m.name}
          initials={initialsOf(m.name)}
          key={m.name}
          src={m.image}
        />
      ))}
    </span>
  );
}

function stepBadge(
  state: StudyState,
  stage: number,
  current: number
): [BadgeVariant, string] {
  // No "Stage Complete" label: a finished stage says what it produced.
  if (state.done[stage]) {
    return ["current-stage-complete", stageDeliverable(state, stage)];
  }
  if (stage === 1 && openIssues(state).length && stage <= frontier(state)) {
    const n = openIssues(state).length;
    return ["warning", `${n} ${n === 1 ? "Issue" : "Issues"} to Resolve`];
  }
  if (stage === 1 && stage === current) {
    const pending = state.findings.filter(
      (f) => f.status === "pending" && !state.excluded.includes(f.resultId)
    ).length;
    if (pending) {
      return ["active", `${pending} findings pending review`];
    }
  }
  if (stage === current) {
    return ["active", "In progress"];
  }
  // Full Text Review holds only shortlisted papers: say so while there are none.
  if (stage === 3 && !reviewPapers(state).length) {
    return ["not-yet-available", "No papers yet"];
  }
  // Results & Findings is under way once a finding has been decided.
  if (
    stage === 1 &&
    state.findings.some((f) => f.status !== "pending") &&
    stage <= frontier(state)
  ) {
    return ["ready-to-open", "In progress"];
  }
  if (stage <= frontier(state) || (state.done[0] && stage < 4)) {
    return ["ready-to-open", "Not started"];
  }
  return ["not-yet-available", "Not started"];
}

const FOLDED_KEY = "pretext-stepper-folded";

/** Phones start folded, so the work is in view; a choice made sticks. */
const readFolded = () => {
  const narrow = () => window.matchMedia("(max-width: 760px)").matches;
  try {
    const saved = localStorage.getItem(FOLDED_KEY);
    return saved === null ? narrow() : saved === "1";
  } catch {
    return narrow();
  }
};

const saveFolded = (folded: boolean) => {
  try {
    localStorage.setItem(FOLDED_KEY, folded ? "1" : "0");
  } catch {
    // Folding still works for this visit without storage.
  }
};

/** The fold the person chose, remembered across visits. */
export function useFoldedStages() {
  const [folded, setFolded] = useState(readFolded);
  const set = (next: boolean) => {
    setFolded(next);
    saveFolded(next);
  };
  return [folded, set] as const;
}

/** The stop's mark: a tick once done, else its number. */
const mark = (variant: BadgeVariant, n: number) =>
  variant === "current-stage-complete" ? <Glyph icon={Tick02Icon} /> : n;

/**
 * The five stages as one line that runs forward, left to right, to an
 * arrow: solid up to the stage you're on, faint beyond it. Each stage is a
 * stop with its name; open, it also says what it's for and where it stands.
 * Folded (by choice, remembered) or once the page is scrolled, only the
 * line, the stops and their names stay.
 */
/**
 * The status line under a stage's title: the open stage's count, and a
 * finished stage's deliverable in X of Y form, never "Stage Complete".
 * Other stages give theirs on hover (Vin #180). "In progress" is a badge.
 */
function StageStatus({ label, shown }: { label: string; shown: boolean }) {
  if (!shown || label === "In progress") {
    return null;
  }
  return <span className="stage-stepper__status">{label}</span>;
}

/** The other stages give their status on hover instead. */
const hoverStatus = (open: boolean, label: string) =>
  open ? undefined : label;

export function StageStepper({
  contracted,
  onToggle,
  project,
  stage,
  state,
}: {
  /** Folded by the person, or the stage has been scrolled. */
  contracted: boolean;
  onToggle: () => void;
  project: string;
  stage: number;
  state: StudyState;
}) {
  const issues = openIssues(state).length;
  const members = projectMembers[project] ?? [];
  return (
    <nav
      aria-label="Study stages"
      className="stage-stepper"
      data-contracted={contracted || undefined}
    >
      <ol className="stage-stepper__list">
        {stages.map(([title, body, id], i) => {
          const [variant, label] = stepBadge(state, i, stage);
          const flagged = i === 1 && issues > 0;
          // Who else has this stage open, on a team project (Vin #68).
          const here = members.filter((m) => m.stage === i);
          const people = peopleLabel(here);
          return (
            <li
              className="stage-stepper__item"
              data-reached={i <= stage ? "" : undefined}
              data-status={variant}
              key={id}
            >
              <a
                aria-current={i === stage ? "step" : undefined}
                aria-label={`${title}: ${label}${people ? `. Viewing now: ${people}` : ""}`}
                className="stage-stepper__link"
                href={projectPath(project, id)}
                title={hoverStatus(
                  i === stage || variant === "current-stage-complete",
                  label
                )}
              >
                <span className="stage-stepper__head">
                  <span aria-hidden="true" className="stage-stepper__dot">
                    {mark(variant, i + 1)}
                  </span>
                  <strong className="stage-stepper__title">{title}</strong>
                  {i === stage ? (
                    <Badge variant="active">In progress</Badge>
                  ) : null}
                  <StagePeople members={here} />
                  {flagged ? (
                    <Badge
                      aria-label={`${issues} open ${issues === 1 ? "issue" : "issues"}`}
                      variant="warning"
                    >
                      {issues}
                    </Badge>
                  ) : null}
                </span>
                {contracted ? null : (
                  <span className="stage-stepper__body">
                    {body}
                    {/* Only the open stage gives its count: each stage counts
                        what matters to it, so counts side by side read as
                        if something were lost between them (Vin #180). The
                        others keep their mark and say it on hover. */}
                    <StageStatus
                      label={label}
                      shown={
                        i === stage || variant === "current-stage-complete"
                      }
                    />
                  </span>
                )}
              </a>
              <span aria-hidden="true" className="stage-stepper__rail" />
            </li>
          );
        })}
      </ol>
      <button
        aria-expanded={!contracted}
        aria-label={contracted ? "Show stage details" : "Hide stage details"}
        className="stage-stepper__toggle"
        onClick={onToggle}
        title={contracted ? "Show stage details" : "Hide stage details"}
        type="button"
      >
        <Glyph icon={contracted ? ArrowDown01Icon : ArrowUp01Icon} />
      </button>
    </nav>
  );
}

/** Back / Next, plus the control that marks the current stage complete. */
export function StageFooter({
  project,
  stage,
  state,
  update,
  completeControl,
}: {
  project: string;
  stage: number;
  state: StudyState;
  update: UpdateStudy;
  /** Replaces the default "Mark stage complete" control. */
  completeControl?: ReactNode;
}) {
  const { toast } = useToast();
  const blocker = stageBlocker(state, stage);
  const done = state.done[stage];
  const go = (to: number) => {
    location.hash = projectPath(project, stages[to][2]);
    window.scrollTo({ behavior: "smooth", top: 0 });
  };
  const complete = () => {
    update((s) => setDone(s, stage, true));
    posthog.capture("stage_completed", {
      stage_id: stages[stage][2],
      stage_number: stage + 1,
    });
    const nextStage = stage + 1 < stages.length ? stage + 1 : null;
    toast(`${stages[stage][0]} marked complete.`, {
      actionLabel:
        nextStage === null ? undefined : `Go to ${stages[nextStage][0]}`,
      onAction: nextStage === null ? undefined : () => go(nextStage),
    });
  };
  let control = completeControl;
  if (control === undefined) {
    control = done ? (
      <div className="stage-footer__status">
        <Badge variant="current-stage-complete">
          {stageDeliverable(state, stage)}
        </Badge>
        <Button
          leadingIcon={<Glyph icon={Undo02Icon} />}
          onClick={() => update((s) => setDone(s, stage, false))}
          variant="no-border-text"
        >
          Reopen stage
        </Button>
      </div>
    ) : (
      <div className="stage-footer__status">
        <Button
          disabled={blocker !== null}
          onClick={complete}
          variant="positive"
        >
          Mark stage complete
        </Button>
        {blocker ? (
          <small className="stage-footer__hint">{blocker}</small>
        ) : null}
      </div>
    );
  }
  return (
    <footer className="stage-footer">
      {stage > 0 ? (
        <Button
          leadingIcon={<Glyph icon={ArrowLeft01Icon} />}
          onClick={() => go(stage - 1)}
          variant="ghost"
        >
          <span>
            Back
            <span className="stage-footer__target">
              {" "}
              to {stages[stage - 1][0]}
            </span>
          </span>
        </Button>
      ) : (
        <span />
      )}
      {control}
      {stage < stages.length - 1 ? (
        <Button
          onClick={() => go(stage + 1)}
          trailingIcon={<Glyph icon={ArrowRight01Icon} />}
        >
          <span>
            Next
            <span className="stage-footer__target">
              : {stages[stage + 1][0]}
            </span>
          </span>
        </Button>
      ) : (
        <span />
      )}
    </footer>
  );
}
