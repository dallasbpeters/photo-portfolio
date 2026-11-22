import ArrowRight01Icon from "@hugeicons-pro/core-stroke-sharp/ArrowRight01Icon";
import DashboardSquare01Icon from "@hugeicons-pro/core-stroke-sharp/DashboardSquare01Icon";
import Image01Icon from "@hugeicons-pro/core-stroke-sharp/Image01Icon";
import Note01Icon from "@hugeicons-pro/core-stroke-sharp/Note01Icon";
import NoteEditIcon from "@hugeicons-pro/core-stroke-sharp/NoteEditIcon";
import RefreshIcon from "@hugeicons-pro/core-stroke-sharp/RefreshIcon";
import Table01Icon from "@hugeicons-pro/core-stroke-sharp/Table01Icon";
import { type ReactNode, useEffect, useState } from "react";
import { Badge } from "../kit/Badge";
import { Button } from "../kit/Button";
import { Dialog } from "../kit/Dialog";
import { ListItem } from "../kit/ListItem";
import { Panel } from "../kit/Panel";
import { Text } from "../kit/Text";
import { useToast } from "../kit/Toast";
import { go, projectPath, stages } from "../navigation";
import { Glyph } from "./Glyph";
import {
  assetLabel,
  assets,
  DRAFTED_WORDS,
  fileSections,
  keyFindings,
  manuscriptSections,
  papers,
  resultRows,
  wordCount,
} from "./studyData";
import {
  draftedSections,
  openIssues,
  type StudyState,
  setDone,
  shortlisted,
  stageBlocker,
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
  project,
  stage,
  state,
}: {
  project: string;
  stage: number;
  state: StudyState;
}) {
  const [detail, setDetail] = useState<number | null>(null);
  const parsed = state.files.some(
    (f) => f.category === "results" && f.status === "parsed"
  );
  if (!parsed) {
    return (
      <Text className="study-panel__empty" variant="small">
        Nothing extracted yet. Upload the Study Results and its tables and
        figures appear here.
      </Text>
    );
  }
  const name = (i: number) => assets[i].replaceAll("LMX-318", project);
  return (
    <>
      <ul className="stage-list">
        {assets.map((asset, i) => (
          <li key={asset}>
            <ListItem
              divider={false}
              icon={
                <Glyph
                  className="list-item__icon"
                  icon={i < 5 ? Image01Icon : Table01Icon}
                />
              }
              label={assetLabel(i)}
              onSelect={() => setDetail(i)}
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
        title={detail === null ? "" : assetLabel(detail)}
      >
        {detail === null ? null : (
          <Text variant="small">
            {`Parsed from ${state.files.find((f) => f.category === "results")?.name ?? "the study results"}. ${resultRows[detail].finding}`}
          </Text>
        )}
      </Dialog>
    </>
  );
}

function KeyFindings({ state }: { state: StudyState }) {
  return (
    <ul className="stage-list">
      {keyFindings.map((f) => {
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
  "Extracted content",
  "Extracted content",
  "Key findings",
  "Key findings",
  "Manuscript",
];

export function StudyLeftPanel({
  project,
  stage,
  state,
  ...panel
}: PanelState & { project: string; stage: number; state: StudyState }) {
  let content: ReactNode = <Sections state={state} />;
  let count: ReactNode = `${draftedSections(state).length}/${manuscriptSections.length}`;
  let footer: ReactNode = (
    <Text variant="small">
      A section counts as drafted at {DRAFTED_WORDS} words.
    </Text>
  );
  if (stage <= 1) {
    content = (
      <ExtractedContent project={project} stage={stage} state={state} />
    );
    count = assets.length;
    footer = <Text variant="small">5 tables · 5 figures</Text>;
  } else if (stage <= 3) {
    content = <KeyFindings state={state} />;
    count = keyFindings.length;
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

/* ---------- right panel: where the stage stands ---------- */

function sectionBadge(provided: boolean, required?: boolean): ReactNode {
  if (provided) {
    return <Badge variant="provided" />;
  }
  if (required) {
    return <Badge variant="warning">Required</Badge>;
  }
  return <Badge variant="optional" />;
}

function summaryRows(state: StudyState, stage: number): [string, ReactNode][] {
  switch (stage) {
    case 0:
      return fileSections.map((section) => {
        const files = state.files.filter((f) => f.category === section.id);
        const provided = files.some((f) => f.status === "parsed");
        const badge = sectionBadge(provided, section.required);
        return [
          section.title,
          <span className="study-summary__value" key={section.id}>
            {badge}
            <span>{plural(files.length, "file")}</span>
          </span>,
        ];
      });
    case 1: {
      const active = resultRows.filter((r) => !state.excluded.includes(r.id));
      return [
        [
          "Reviewed",
          `${active.filter((r) => state.reviewed.includes(r.id)).length} of ${active.length}`,
        ],
        ["Open parsing issues", openIssues(state).length],
        ["Excluded", state.excluded.length],
      ];
    }
    case 2: {
      const count = (status: string) =>
        papers.filter((p) => state.paperStatus[p.id] === status).length;
      const triaged =
        count("shortlisted") + count("reviewed") + count("excluded");
      return [
        ["Shortlisted", count("shortlisted")],
        ["Reviewed", count("reviewed")],
        ["Excluded", count("excluded")],
        ["Not yet triaged", papers.length - triaged],
      ];
    }
    case 3: {
      const list = shortlisted(state);
      return [
        [
          "Papers read",
          `${list.filter((p) => state.readPapers.includes(p.id)).length} of ${list.length}`,
        ],
        ["Passages linked", state.links.length],
        [
          "Interpretations",
          `${keyFindings.filter((f) => state.interpretations[f.id]?.trim()).length} of ${keyFindings.length}`,
        ],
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
  "Upload summary",
  "Review progress",
  "Screening progress",
  "Reading progress",
  "Manuscript progress",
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
  const blocker = stageBlocker(state, stage);
  const parsed = state.files.filter((f) => f.status === "parsed").length;
  useEffect(() => {
    if (!rebuilding) {
      return;
    }
    const timer = window.setTimeout(() => {
      setRebuilding(false);
      toast(`Study summary rebuilt from ${plural(parsed, "document")}.`);
    }, REBUILD_MS);
    return () => window.clearTimeout(timer);
  }, [rebuilding, parsed, toast]);

  let status = "Ready to mark complete.";
  if (state.done[stage]) {
    status = "Stage complete.";
  } else if (blocker) {
    status = blocker;
  }
  const next = stage + 1 < stages.length ? stage + 1 : null;
  return (
    <Panel
      className="study-panel study-panel--right"
      footer={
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
              onClick={() => {
                if (!blocker) {
                  update((s) => setDone(s, stage, true));
                }
                go(projectPath(project, stages[next][2]));
              }}
              trailingIcon={<Glyph icon={ArrowRight01Icon} />}
            >
              Continue to {stages[next][0]}
            </Button>
          )}
          {stage === 0 ? (
            <Button
              disabled={rebuilding || parsed === 0}
              leadingIcon={<Glyph icon={RefreshIcon} />}
              onClick={() => setRebuilding(true)}
              variant="ghost"
            >
              {rebuilding ? "Rebuilding…" : "Rebuild study summary"}
            </Button>
          ) : null}
        </div>
      }
      onOpenChange={panel.onOpenChange}
      open={panel.open}
      progress={{ label: stages[stage][0], value: stageProgress(state, stage) }}
      title={RIGHT_TITLES[stage]}
      toggleSide="left"
      variant="workspace"
    >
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
    </Panel>
  );
}
