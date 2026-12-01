import ArrowLeft01Icon from "@hugeicons-pro/core-stroke-sharp/ArrowLeft01Icon";
import ArrowRight01Icon from "@hugeicons-pro/core-stroke-sharp/ArrowRight01Icon";
import CircleLock02Icon from "@hugeicons-pro/core-stroke-sharp/CircleLock02Icon";
import DashboardSquare01Icon from "@hugeicons-pro/core-stroke-sharp/DashboardSquare01Icon";
import FileDownloadIcon from "@hugeicons-pro/core-stroke-sharp/FileDownloadIcon";
import Image01Icon from "@hugeicons-pro/core-stroke-sharp/Image01Icon";
import Note01Icon from "@hugeicons-pro/core-stroke-sharp/Note01Icon";
import NoteEditIcon from "@hugeicons-pro/core-stroke-sharp/NoteEditIcon";
import RefreshIcon from "@hugeicons-pro/core-stroke-sharp/RefreshIcon";
import TableIcon from "@hugeicons-pro/core-stroke-sharp/TableIcon";
import { type ReactNode, useEffect, useState } from "react";
import { Button } from "../kit/Button";
import { Card } from "../kit/Card";
import { Dialog } from "../kit/Dialog";
import { Input } from "../kit/Input";
import { ListItem } from "../kit/ListItem";
import { Panel } from "../kit/Panel";
import { Tag } from "../kit/Tag";
import { Text } from "../kit/Text";
import { useToast } from "../kit/Toast";
import { go, projectPath, stages } from "../navigation";
import { downloadText } from "./downloadText";
import {
  FullTextLibrary,
  PAPER_STATUS_EVENT,
  type ReviewItem,
} from "./FullTextLibrary";
import { Glyph } from "./Glyph";
import { IngestionProcessingDialog } from "./IngestionProcessingDialog";
import {
  DRAFTED_WORDS,
  fileSections,
  manuscriptSections,
  resultById,
  wordCount,
} from "./studyData";
import {
  approvedFindings,
  draftedSections,
  fullTextReviewStatus,
  isReviewed,
  openIssues,
  reviewPapers,
  type StudyState,
  setDone,
  shortlisted,
  stageBlocker,
  stageDeliverable,
  stageProgress,
  type UpdateStudy,
} from "./useStudy";
import "./StageParts.css";
import "./StudyPanels.css";

const REBUILD_MS = 900;

interface PanelState {
  onOpenChange: (open: boolean) => void;
  open: boolean;
}

const plural = (n: number, one: string, many = `${one}s`) =>
  `${n} ${n === 1 ? one : many}`;

/* ---------- left panel: what the stage works on ---------- */

function ExtractedContent({
  onView,
  project,
  stage,
  state,
  viewing,
}: {
  /** On Project setup: opens the item in the page instead of a dialog. */
  onView?: (id: string) => void;
  project: string;
  stage: number;
  state: StudyState;
  viewing?: string | null;
}) {
  const [detail, setDetail] = useState<number | null>(null);
  const [filter, setFilter] = useState("");
  const sources = state.files.filter(
    (f) => f.category === "results" && f.status === "parsed"
  );
  const parsed = sources.length > 0;
  if (!parsed) {
    return (
      <Text className="study-panel__empty" variant="small">
        Nothing extracted yet. Upload the Study Results and its tables and
        figures appear here.
      </Text>
    );
  }
  const rows = state.resultOrder.flatMap((id) => resultById.get(id) ?? []);
  const name = (i: number) => rows[i].title.replaceAll("LMX-318", project);
  const label = (i: number) => state.resultLabels[rows[i].id] || rows[i].label;
  const term = filter.trim().toLowerCase();
  const shown = rows
    .map((row, i) => ({ i, row }))
    .filter(
      ({ i }) => !term || `${label(i)} ${name(i)}`.toLowerCase().includes(term)
    );
  return (
    <>
      {rows.length > 6 ? (
        <Input
          label="Filter tables and figures"
          onValueChange={setFilter}
          placeholder="Filter tables and figures"
          value={filter}
          variant="search"
        />
      ) : null}
      {/* Grouped under the file they came from, so near-identical titles
          are told apart by their source. */}
      <Text as="h3" className="extracted-content__source" variant="small">
        From {sources.map((f) => f.name).join(", ")}
      </Text>
      {shown.length === 0 ? (
        <Text variant="small">No tables or figures match “{filter}”.</Text>
      ) : null}
      <ul className="extracted-content-list">
        {shown.map(({ i, row }) => (
          <li data-result-id={row.id} key={row.id} title={name(i)}>
            <ListItem
              current={Boolean(onView) && viewing === row.id}
              divider={false}
              icon={
                <span
                  aria-label={row.kind === "figure" ? "Figure" : "Table"}
                  role="img"
                  title={row.kind === "figure" ? "Figure" : "Table"}
                >
                  <Glyph
                    className="list-item__icon"
                    icon={row.kind === "figure" ? Image01Icon : TableIcon}
                  />
                </span>
              }
              label={label(i)}
              onSelect={() => (onView ? onView(row.id) : setDetail(i))}
            >
              {name(i)}
            </ListItem>
          </li>
        ))}
      </ul>
      <Dialog
        cancelLabel="Close"
        confirmLabel={
          stage === 1 ? "Show in results table" : "View in Results & Findings"
        }
        description={detail === null ? "" : name(detail)}
        onConfirm={() => {
          setDetail(null);
          if (stage !== 1) {
            go(projectPath(project, "results"));
          }
        }}
        onOpenChange={(open) => {
          if (!open) {
            setDetail(null);
          }
        }}
        open={detail !== null}
        title={detail === null ? "" : rows[detail].label}
      >
        {detail === null ? null : (
          <Text variant="small">
            {`Parsed from ${state.files.find((f) => f.category === "results")?.name ?? "the study results"}. ${rows[detail].finding}`}
          </Text>
        )}
      </Dialog>
    </>
  );
}

function KeyFindings({ state }: { state: StudyState }) {
  return (
    <ul className="stage-list">
      {approvedFindings(state).map((f) => {
        const links = state.links.filter((l) => l.findingId === f.id).length;
        const interpreted = Boolean(state.interpretations[f.id]?.trim());
        return (
          <li key={f.id}>
            <ListItem
              divider={false}
              icon={<Glyph className="list-item__icon" icon={Note01Icon} />}
              label={f.label}
            >
              {plural(links, "passage")} linked ·{" "}
              {interpreted ? "interpretation drafted" : "no interpretation yet"}
            </ListItem>
          </li>
        );
      })}
    </ul>
  );
}

function Sections({ state }: { state: StudyState }) {
  return (
    <ul className="stage-list">
      {manuscriptSections.map((m) => {
        const words = wordCount(state.sections[m.id]);
        return (
          <li key={m.id}>
            <ListItem
              divider={false}
              icon={<Glyph className="list-item__icon" icon={NoteEditIcon} />}
              label={m.title}
            >
              {plural(words, "word")} ·{" "}
              {words >= DRAFTED_WORDS ? "drafted" : "not drafted"}
            </ListItem>
          </li>
        );
      })}
    </ul>
  );
}

const LEFT_TITLES = [
  "Extracted Content",
  "Extracted Content",
  "Key Findings",
  "Key Findings",
  "Manuscript",
];

export function StudyLeftPanel({
  onView,
  viewing,
  reviewItem,
  onReviewItem,
  update,
  project,
  stage,
  state,
  ...panel
}: PanelState & {
  project: string;
  stage: number;
  state: StudyState;
  reviewItem: ReviewItem;
  onReviewItem: (item: ReviewItem) => void;
  update: UpdateStudy;
  onView?: (id: string) => void;
  viewing?: string | null;
}) {
  if (stage === 3) {
    return (
      <FullTextLibrary
        {...panel}
        item={reviewItem}
        onItem={onReviewItem}
        state={state}
        update={update}
      />
    );
  }
  let content: ReactNode = <Sections state={state} />;
  let count: ReactNode = `${draftedSections(state).length}/${manuscriptSections.length}`;
  let footer: ReactNode = (
    <Text variant="small">
      A section counts as drafted at {DRAFTED_WORDS} words.
    </Text>
  );
  if (stage <= 1) {
    content = (
      <ExtractedContent
        onView={stage === 0 ? onView : undefined}
        project={project}
        stage={stage}
        state={state}
        viewing={viewing}
      />
    );
    count = state.resultOrder.length;
    const tables = state.resultOrder.filter(
      (id) => resultById.get(id)?.kind === "table"
    ).length;
    footer = (
      <Text variant="small">
        {plural(tables, "table")} ·{" "}
        {plural(state.resultOrder.length - tables, "figure")}
      </Text>
    );
  } else if (stage <= 3) {
    content = <KeyFindings state={state} />;
    count = approvedFindings(state).length;
    footer = (
      <Text variant="small">
        {plural(shortlisted(state).length, "paper")} shortlisted as evidence.
      </Text>
    );
  }
  return (
    <Panel
      className="study-panel study-panel--left"
      count={count}
      footer={footer}
      onOpenChange={panel.onOpenChange}
      open={panel.open}
      title={LEFT_TITLES[stage]}
      toggleSide="right"
      variant="workspace"
    >
      {content}
    </Panel>
  );
}

const reviewStatuses = [
  "needs-full-text",
  "ready-to-review",
  "reviewed",
  "needs-attention",
] as const;

/** A status and its count; with papers in it, a way to list just those. */
function StatusCount({
  count,
  status,
}: {
  count: number;
  status: (typeof reviewStatuses)[number];
}) {
  return (
    <li>
      <Tag variant={status} />
      {count ? (
        <Button
          aria-label={`Show the ${count} papers with this status`}
          className="full-text-progress__count"
          onClick={() =>
            window.dispatchEvent(
              new CustomEvent(PAPER_STATUS_EVENT, { detail: status })
            )
          }
          title="Show these papers in the list"
          variant="no-border-text"
        >
          {count}
        </Button>
      ) : (
        <span>{count}</span>
      )}
    </li>
  );
}

function FullTextProgressPanel({
  project,
  state,
  update,
  ...panel
}: PanelState & {
  project: string;
  state: StudyState;
  update: UpdateStudy;
}) {
  const list = reviewPapers(state);
  const blocker = list.length
    ? stageBlocker(state, 3)
    : "Add a paper and link a passage to a finding first.";
  return (
    <Panel
      {...panel}
      className="study-panel study-panel--right"
      footer={
        <div className="study-panel__actions">
          <Button
            leadingIcon={<Glyph icon={ArrowLeft01Icon} />}
            onClick={() => go(projectPath(project, "evidence"))}
            variant="no-border-text"
          >
            Back to Evidence Screening
          </Button>
          <Button
            disabled={Boolean(blocker)}
            leadingIcon={
              blocker ? <Glyph icon={CircleLock02Icon} /> : undefined
            }
            onClick={() => {
              update((s) => setDone(s, 3, true));
              go(projectPath(project, "draft"));
            }}
          >
            Continue to Manuscript Drafting
          </Button>
          {blocker ? <Text variant="small">{blocker}</Text> : null}
        </div>
      }
      title="Review Progress"
      toggleSide="left"
    >
      <div className="full-text-progress">
        <Text variant="small">
          {list.length
            ? "Track each paper from full text to reviewed."
            : "Progress appears here once you add a paper."}
        </Text>
        {list.length ? (
          <>
            <Card title="Papers">
              <ul>
                {reviewStatuses.map((status) => (
                  <StatusCount
                    count={
                      list.filter(
                        (paper) => fullTextReviewStatus(state, paper) === status
                      ).length
                    }
                    key={status}
                    status={status}
                  />
                ))}
              </ul>
            </Card>
            <Button
              leadingIcon={<Glyph icon={FileDownloadIcon} />}
              onClick={() => {
                const findings = approvedFindings(state);
                const summary = findings.map((f) =>
                  [
                    f.label,
                    state.interpretations[f.id]?.trim() ||
                      "No interpretation yet.",
                  ].join("\n")
                );
                downloadText(
                  `${project}-interpretations.txt`,
                  [`${project} · Interpretations summary`, ...summary].join(
                    "\n\n"
                  )
                );
              }}
              variant="ghost"
            >
              Export interpretations
            </Button>
          </>
        ) : null}
      </div>
    </Panel>
  );
}

/* ---------- right panel: where the stage stands ---------- */

function summaryRows(state: StudyState, stage: number): [string, ReactNode][] {
  switch (stage) {
    case 0:
      // A readiness checklist: what is in, what is still needed, what is
      // optional. The file counts themselves are on each card.
      return fileSections.map((section) => {
        const files = state.files.filter((f) => f.category === section.id);
        let standing = section.required ? "Still needed" : "Optional";
        if (files.length) {
          standing = `Added · ${plural(files.length, "file")}`;
        }
        return [section.title, standing];
      });
    case 1: {
      const active = state.resultOrder.filter(
        (id) => !state.excluded.includes(id)
      );
      return [
        [
          "Reviewed",
          `${active.filter((id) => isReviewed(state, id)).length} of ${active.length}`,
        ],
        ["Open parsing issues", openIssues(state).length],
        ["Excluded", state.excluded.length],
      ];
    }
    default:
      return [
        [
          "Sections drafted",
          `${draftedSections(state).length} of ${manuscriptSections.length}`,
        ],
        [
          "Words",
          manuscriptSections.reduce(
            (n, m) => n + wordCount(state.sections[m.id]),
            0
          ),
        ],
        ["Status", state.submitted ? "Submitted" : "Draft"],
      ];
  }
}

const RIGHT_TITLES = [
  "Upload Summary",
  "Review Progress",
  "Screening Progress",
  "Reading Progress",
  "Manuscript Progress",
];

export function StudyRightPanel({
  project,
  stage,
  state,
  update,
  ...panel
}: PanelState & {
  project: string;
  stage: number;
  state: StudyState;
  update: UpdateStudy;
}) {
  const { toast } = useToast();
  const [rebuilding, setRebuilding] = useState(false);
  const [processingOpen, setProcessingOpen] = useState(false);
  const blocker = stageBlocker(state, stage);
  const parsed = state.files.filter((f) => f.status === "parsed").length;
  useEffect(() => {
    if (!rebuilding) {
      return;
    }
    const timer = window.setTimeout(() => {
      setRebuilding(false);
      toast(`Study digest rebuilt from ${plural(parsed, "document")}.`);
    }, REBUILD_MS);
    return () => window.clearTimeout(timer);
  }, [rebuilding, parsed, toast]);

  if (stage === 3) {
    return (
      <FullTextProgressPanel
        {...panel}
        project={project}
        state={state}
        update={update}
      />
    );
  }
  let status = "Ready to mark complete.";
  if (state.done[stage]) {
    status = `${stageDeliverable(state, stage)}.`;
  } else if (blocker) {
    status = blocker;
  }
  const next = stage + 1 < stages.length ? stage + 1 : null;
  const actions = (
    <div className="study-panel__actions">
      {next === null ? (
        <Button
          leadingIcon={<Glyph icon={DashboardSquare01Icon} />}
          onClick={() => go("/dashboard")}
        >
          Back to projects
        </Button>
      ) : (
        <Button
          disabled={stage === 0 && Boolean(blocker)}
          onClick={() => {
            if (stage === 0) {
              setProcessingOpen(true);
              return;
            }
            if (!blocker) {
              update((s) => setDone(s, stage, true));
            }
            go(projectPath(project, stages[next][2]));
          }}
          trailingIcon={<Glyph icon={ArrowRight01Icon} />}
        >
          {stage === 0
            ? "Continue to Findings"
            : `Continue to ${stages[next][0]}`}
        </Button>
      )}
      {stage === 0 ? (
        <Button
          disabled={rebuilding || parsed === 0}
          leadingIcon={<Glyph icon={RefreshIcon} />}
          onClick={() => setRebuilding(true)}
          variant="ghost"
        >
          {rebuilding ? "Rebuilding…" : "Rebuild study digest"}
        </Button>
      ) : null}
    </div>
  );
  const summary = (
    <>
      {" "}
      <dl className="study-summary">
        {summaryRows(state, stage).map(([label, value]) => (
          <div className="study-summary__row" key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <Text className="study-summary__status" variant="small">
        {status}
      </Text>
    </>
  );
  return (
    <>
      <Panel
        className="study-panel study-panel--right"
        footer={actions}
        onOpenChange={panel.onOpenChange}
        open={panel.open}
        progress={{
          label: stages[stage][0],
          value: stageProgress(state, stage),
        }}
        title={RIGHT_TITLES[stage]}
        toggleSide="left"
        variant="workspace"
      >
        {summary}
      </Panel>
      {stage === 0 && next !== null ? (
        <IngestionProcessingDialog
          onContinue={() => {
            update((s) => setDone(s, stage, true));
            setProcessingOpen(false);
            go(projectPath(project, stages[next][2]));
          }}
          onOpenChange={setProcessingOpen}
          open={processingOpen}
        />
      ) : null}
    </>
  );
}
