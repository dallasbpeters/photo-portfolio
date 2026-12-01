import AddCircleIcon from "@hugeicons-pro/core-stroke-sharp/AddCircleIcon";
import ArrowLeft01Icon from "@hugeicons-pro/core-stroke-sharp/ArrowLeft01Icon";
import BookOpen01Icon from "@hugeicons-pro/core-stroke-sharp/BookOpen01Icon";
import CheckmarkCircle02Icon from "@hugeicons-pro/core-stroke-sharp/CheckmarkCircle02Icon";
import Download04Icon from "@hugeicons-pro/core-stroke-sharp/Download04Icon";
import File01Icon from "@hugeicons-pro/core-stroke-sharp/File01Icon";
import FileEditIcon from "@hugeicons-pro/core-stroke-sharp/FileEditIcon";
import LeftToRightListNumberIcon from "@hugeicons-pro/core-stroke-sharp/LeftToRightListNumberIcon";
import Mail01Icon from "@hugeicons-pro/core-stroke-sharp/Mail01Icon";
import Sent02Icon from "@hugeicons-pro/core-stroke-sharp/Sent02Icon";
import SlidersHorizontalIcon from "@hugeicons-pro/core-stroke-sharp/SlidersHorizontalIcon";
import Tick02Icon from "@hugeicons-pro/core-stroke-sharp/Tick02Icon";
import { useEffect, useState } from "react";
import { Button } from "../kit/Button";
import { Card } from "../kit/Card";
import { Dialog } from "../kit/Dialog";
import { Divider } from "../kit/Divider";
import { Menu, type MenuItem } from "../kit/Menu";
import { Panel } from "../kit/Panel";
import { Text } from "../kit/Text";
import { useToast } from "../kit/Toast";
import { Tooltip } from "../kit/Tooltip";
import { go, projectPath } from "../navigation";
import { downloadText } from "./downloadText";
import { Glyph } from "./Glyph";
import { beginReviewerResponse } from "./ReviewerResponse";
import {
  RightPanelTabs,
  type RightTab,
  SourceUpdatesPanel,
} from "./SourceUpdatesPanel";
import {
  pendingUpdates,
  seedSourceUpdates,
  unrecordedSections,
  withSourceRecord,
} from "./sourceUpdates";
import {
  chapterTypes,
  DRAFTED_WORDS,
  type Manuscript,
  manuscriptSections,
  manuscriptsFor,
  plainText,
  type SectionId,
  wordCount,
} from "./studyData";
import {
  approvedFindings,
  draftedSections,
  type StudyState,
  setDone,
  stageBlocker,
  type UpdateStudy,
} from "./useStudy";
import "./DraftingPanels.css";

/** What the drafting workspace shows in its middle column. */
export type DraftView = "setup" | "plan" | "references" | SectionId;

interface PanelState {
  onOpenChange: (open: boolean) => void;
  open: boolean;
}

const PARAGRAPHS = /\n\s*\n/;

/** Interpretations are written one paragraph each. */
export const interpretationCount = (text: string | undefined) =>
  text?.trim() ? text.trim().split(PARAGRAPHS).length : 0;

/** Papers with at least one passage linked to a finding. */
export const citedPapers = (state: StudyState) => [
  ...new Set(state.links.map((l) => l.paperId)),
];

const plural = (n: number, one: string, many = `${one}s`) =>
  `${n} ${n === 1 ? one : many}`;

export const chapterTypeLabel = (state: StudyState) =>
  (
    chapterTypes.find((c) => c.value === state.setup.chapterType) ??
    chapterTypes[0]
  ).label;

export function manuscriptText(project: string, state: StudyState) {
  return [
    `${project} · Thesis Chapter ${state.setup.chapterNumber}`,
    ...manuscriptSections.map(
      (m) => `\n${m.title}\n\n${plainText(state.sections[m.id])}`
    ),
  ].join("\n");
}

function NavButton({
  active,
  children,
  icon,
  onSelect,
  primary = false,
}: {
  active: boolean;
  children: string;
  icon: typeof FileEditIcon;
  onSelect: () => void;
  primary?: boolean;
}) {
  return (
    <Button
      aria-current={active ? "page" : undefined}
      className="drafting-nav__item"
      data-kind={primary ? "step" : "section"}
      leadingIcon={<Glyph icon={icon} />}
      onClick={onSelect}
      variant="no-border-text"
    >
      {children}
    </Button>
  );
}

/** Switches the manuscript being drafted. Versions are listed under their manuscript. */
function ManuscriptPicker({
  project,
  state,
  update,
}: {
  project: string;
  state: StudyState;
  update: UpdateStudy;
}) {
  const all = manuscriptsFor(project);
  const current = all.find((m) => m.id === state.manuscriptId) ?? all[0];
  const active = all.filter((m) => !m.group);
  const groups = [...new Set(all.flatMap((m) => m.group ?? []))];
  const option = (m: Manuscript): MenuItem => ({
    id: m.id,
    label: (
      <span
        className="manuscript-option"
        data-current={m.id === current.id || undefined}
        data-version={m.group ? true : undefined}
      >
        <span className="manuscript-option__check">
          {m.id === current.id ? <Glyph icon={Tick02Icon} /> : null}
        </span>
        <span className="manuscript-option__text">
          <span className="manuscript-option__name">{m.name}</span>
          <span className="manuscript-option__type">
            {[m.type, m.note].filter(Boolean).join(" · ")}
          </span>
        </span>
      </span>
    ),
    onSelect: () => update((s) => ({ ...s, manuscriptId: m.id })),
  });
  const heading = (id: string, label: string): MenuItem => ({
    disabled: true,
    id: `heading-${id}`,
    label: (
      <span
        className="manuscript-heading"
        data-group={id !== "active" || undefined}
      >
        {label}
      </span>
    ),
  });
  return (
    <Menu
      aria-label={`Manuscript: ${current.name}. Choose another manuscript`}
      className="drafting-nav__manuscript"
      items={[
        heading("active", `Active · ${active.length}`),
        ...active.map(option),
        ...groups.flatMap((group) => [
          heading(group, group),
          ...all.filter((m) => m.group === group).map(option),
        ]),
      ]}
    >
      <Glyph icon={File01Icon} />
      <span className="drafting-nav__manuscript-text">
        <span className="drafting-nav__manuscript-name">
          {current.group ? `${current.group} · ${current.name}` : current.name}
        </span>
        <span className="drafting-nav__manuscript-type">
          {current.type === "Thesis Chapter"
            ? chapterTypeLabel(state)
            : current.type}
        </span>
      </span>
    </Menu>
  );
}

export function DraftingNavPanel({
  onView,
  project,
  state,
  update,
  view,
  ...panel
}: PanelState & {
  onView: (view: DraftView) => void;
  project: string;
  state: StudyState;
  update: UpdateStudy;
  view: DraftView;
}) {
  const { toast } = useToast();
  return (
    <Panel
      className="study-panel study-panel--left drafting-nav"
      count={`${draftedSections(state).length}/${manuscriptSections.length}`}
      footer={
        <Text variant="small">
          A section counts as drafted at {DRAFTED_WORDS} words.
        </Text>
      }
      onOpenChange={panel.onOpenChange}
      open={panel.open}
      title="Manuscript"
      toggleSide="right"
      variant="workspace"
    >
      <ManuscriptPicker project={project} state={state} update={update} />
      <nav aria-label="Manuscript" className="drafting-nav__list">
        <NavButton
          active={view === "setup"}
          icon={SlidersHorizontalIcon}
          onSelect={() => onView("setup")}
          primary
        >
          Drafting Setup
        </NavButton>
        <NavButton
          active={view === "plan"}
          icon={LeftToRightListNumberIcon}
          onSelect={() => onView("plan")}
          primary
        >
          Manuscript Plan
        </NavButton>
        <Divider />
        <Text as="h3" variant="section-heading">
          Manuscript sections
        </Text>
        {manuscriptSections.map((m) => (
          <NavButton
            active={view === m.id}
            icon={FileEditIcon}
            key={m.id}
            onSelect={() => onView(m.id)}
          >
            {m.title}
          </NavButton>
        ))}
        <NavButton
          active={view === "references"}
          icon={BookOpen01Icon}
          onSelect={() => onView("references")}
        >
          References
        </NavButton>
        <Button
          className="drafting-nav__item drafting-nav__add"
          leadingIcon={<Glyph icon={AddCircleIcon} />}
          onClick={() =>
            toast("Custom sections are set up in the Manuscript Plan.")
          }
          variant="no-border-text"
        >
          Add Section
        </Button>
      </nav>
    </Panel>
  );
}

/**
 * Starts a review round. Reviews come back on a submitted version, so before
 * submitting it asks once and submits this version first, rather than
 * leaving the button dead until the reader finds Submit.
 */
function BeginReviewerResponse({
  state,
  update,
}: {
  state: StudyState;
  update: UpdateStudy;
}) {
  const { toast } = useToast();
  const button = (onClick?: () => void) => (
    <Button
      leadingIcon={<Glyph icon={Mail01Icon} />}
      onClick={onClick}
      variant="ghost"
    >
      Begin Reviewer Response
    </Button>
  );
  if (state.submitted) {
    return (
      <Tooltip content="Opens the review round form below the manuscript.">
        {button(beginReviewerResponse)}
      </Tooltip>
    );
  }
  return (
    <Dialog
      confirmLabel="Submit and begin"
      description="Reviews come back on a submitted version, so this version is submitted and locked as the record of what was reviewed. You can reopen the draft afterwards."
      onConfirm={() => {
        update((s) => ({ ...setDone(s, 4, true), submitted: true }));
        toast("Manuscript submitted. Start the review round below.");
        beginReviewerResponse();
      }}
      title="Submit this version and begin the reviewer response?"
      trigger={
        <Tooltip content="Submits this version, then opens the review round form.">
          {button()}
        </Tooltip>
      }
    />
  );
}

/**
 * Sends the manuscript to co-authors: the page's one filled action, in the
 * right panel beside export, as Pretext has it.
 */
function SubmitManuscript({
  state,
  update,
}: {
  state: StudyState;
  update: UpdateStudy;
}) {
  const { toast } = useToast();
  const pending = pendingUpdates(state).length;
  const blocker =
    stageBlocker(state, 4) ??
    (pending
      ? `Resolve ${pending === 1 ? "the pending source update" : `${pending} pending source updates`} first: Incorporate or Ignore each one under Source updates.`
      : null);
  if (state.submitted) {
    return null;
  }
  return (
    <>
      <Dialog
        confirmLabel="Submit"
        description={`All ${manuscriptSections.length} sections will be sent to your co-authors for review. You can reopen the draft afterwards.`}
        onConfirm={() => {
          update((s) => ({ ...setDone(s, 4, true), submitted: true }));
          toast("Manuscript submitted for co-author review.");
        }}
        title="Submit the manuscript?"
        trigger={
          <Tooltip content="Sends every section to your co-authors for review and marks Manuscript Drafting done. You can reopen the draft afterwards.">
            <Button
              disabled={blocker !== null}
              leadingIcon={<Glyph icon={Sent02Icon} />}
              variant="positive"
            >
              Submit manuscript
            </Button>
          </Tooltip>
        }
      />
      {blocker ? (
        <Text className="study-panel__empty" variant="small">
          {blocker}
        </Text>
      ) : null}
    </>
  );
}

export function DraftingStatusPanel({
  project,
  state,
  update,
  ...panel
}: PanelState & {
  project: string;
  state: StudyState;
  update: UpdateStudy;
}) {
  const { toast } = useToast();
  const [tab, setTab] = useState<RightTab>("status");
  // Sections drafted before sources were recorded (seeded text, older saves)
  // take today's sources as their starting point; a demo project saved
  // before the samples existed gets them once (seedSourceUpdates).
  const unrecorded = unrecordedSections(state).join(",");
  const unseeded = !state.sourceUpdatesSeeded;
  useEffect(() => {
    if (unrecorded || unseeded) {
      update((s) =>
        seedSourceUpdates(
          unrecordedSections(s).reduce(
            (next, id) => withSourceRecord(next, id),
            s
          )
        )
      );
    }
  }, [unrecorded, unseeded, update]);
  const findings = approvedFindings(state);
  const interpreted = findings.filter((f) =>
    interpretationCount(state.interpretations[f.id])
  );
  const interpretations = interpreted.reduce(
    (n, f) => n + interpretationCount(state.interpretations[f.id]),
    0
  );
  const topics = state.backgroundTopics.filter((t) => t.accepted).length;
  const drafted = manuscriptSections.some((m) =>
    wordCount(state.sections[m.id])
  );
  const rows = [
    [CheckmarkCircle02Icon, `${plural(findings.length, "Finding")} selected`],
    [BookOpen01Icon, `${plural(topics, "background topic")} selected`],
    [
      File01Icon,
      `${plural(interpretations, "approved Interpretation")} across ${plural(interpreted.length, "Key Finding")}`,
    ],
    [BookOpen01Icon, `${plural(citedPapers(state).length, "cited reference")}`],
  ] as const;
  return (
    <Panel
      className="study-panel study-panel--right drafting-status"
      footer={
        <div className="study-panel__actions">
          <Button
            leadingIcon={<Glyph icon={ArrowLeft01Icon} />}
            onClick={() => go(projectPath(project, "full-text"))}
            variant="no-border-text"
          >
            Back to Full Text Review
          </Button>
          <Tooltip
            content={
              drafted
                ? "Downloads the working draft as plain text, to share or keep a copy. It doesn't submit anything."
                : "Draft at least one section to export a working draft."
            }
          >
            <Button
              disabled={!drafted}
              leadingIcon={<Glyph icon={Download04Icon} />}
              onClick={() => {
                downloadText(
                  `${project.replace(/\s+/g, "_")}_manuscript.txt`,
                  manuscriptText(project, state)
                );
                toast("Manuscript draft exported as plain text.");
              }}
              variant="ghost"
            >
              Export Manuscript Draft
            </Button>
          </Tooltip>
          <SubmitManuscript state={state} update={update} />
          <Card className="drafting-status__reviews" title="Reviews received?">
            Start a review round for this manuscript version to address the
            reviewers' comments and revise it into a new version.
          </Card>
          <BeginReviewerResponse state={state} update={update} />
        </div>
      }
      onOpenChange={panel.onOpenChange}
      open={panel.open}
      title={<RightPanelTabs onChange={setTab} state={state} tab={tab} />}
      toggleSide="left"
      variant="workspace"
    >
      {tab === "sources" ? (
        <SourceUpdatesPanel state={state} update={update} />
      ) : (
        <>
          <section className="drafting-status__group">
            <Text as="h3" variant="section-heading">
              Manuscript Status
            </Text>
            <Text className="study-panel__empty" variant="small">
              {project}
            </Text>
            <ul className="drafting-status__facts">
              {rows.map(([icon, label]) => (
                <li key={label}>
                  <Glyph icon={icon} />
                  <span>{label}</span>
                </li>
              ))}
            </ul>
          </section>
          <Divider />
          <section className="drafting-status__group">
            <Text as="h3" variant="section-heading">
              Key Finding Readiness
            </Text>
            <ul className="drafting-status__findings">
              {findings.map((f) => {
                const count = interpretationCount(state.interpretations[f.id]);
                return (
                  <li data-ready={count > 0} key={f.id}>
                    <span aria-hidden className="drafting-status__dot" />
                    <span className="drafting-status__finding">
                      <span className="drafting-status__label" title={f.label}>
                        {f.label}
                      </span>
                      <Text as="span" variant="small">
                        {count
                          ? `${plural(count, "approved Interpretation")}`
                          : "No approved Interpretation yet"}
                      </Text>
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        </>
      )}
    </Panel>
  );
}
