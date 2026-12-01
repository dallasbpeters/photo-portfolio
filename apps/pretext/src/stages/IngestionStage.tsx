import { useEffect } from "react";
import { Badge } from "../kit/Badge";
import { Button } from "../kit/Button";
import { Card } from "../kit/Card";
import { Checkbox } from "../kit/Checkbox";
import { Progress } from "../kit/Progress";
import { Text } from "../kit/Text";
import { useToast } from "../kit/Toast";
import posthog from "../posthog";
import { FileActions, useFileSelection } from "./FileSelection";
import { IngestionGuide } from "./IngestionGuide";
import type { Sorted } from "./IntakeDrop";
import { StageAsk } from "./StageAsk";
import { StudyDigest } from "./StudyDigest";
import {
  type FileSection,
  fileSections,
  formatSize,
  resultById,
  type StudyFile,
} from "./studyData";
import { type StudyState, type UpdateStudy, uploading } from "./useStudy";
import "./IngestionStage.css";

/** Break long file names after _ . or -, not mid-word: each gets a zero-width space after it. */
const NAME_BREAKS = /([_.-])/g;

const MAX_BYTES = 50 * 1_048_576;
const TICK_MS = 280;
const STEP = 18;

function parsedDetail(file: StudyFile) {
  if (file.category === "results") {
    return "Parsed 2 tables, 1 figure";
  }
  if (file.category === "context") {
    return "Protocol details recognised";
  }
  return "Ready";
}

/** Advances every in-flight upload until it parses (or fails on size). */
function useUploadSimulation(state: StudyState, update: UpdateStudy) {
  const active = uploading(state);
  useEffect(() => {
    if (!active) {
      return;
    }
    const timer = window.setInterval(() => {
      update((s) => ({
        ...s,
        files: s.files.map((f) => {
          if (f.status !== "uploading") {
            return f;
          }
          const progress = Math.min(100, f.progress + STEP);
          if (f.size > MAX_BYTES && progress > 40) {
            return {
              ...f,
              detail: "Larger than 50 MB. Split the document and try again.",
              progress,
              status: "error",
            };
          }
          if (progress < 100) {
            return { ...f, detail: "Uploading…", progress };
          }
          return { ...f, detail: parsedDetail(f), progress, status: "parsed" };
        }),
      }));
    }, TICK_MS);
    return () => window.clearInterval(timer);
  }, [active, update]);
}

function FileRowView({
  file,
  selected,
  onSelectedChange,
}: {
  file: StudyFile;
  selected: boolean;
  onSelectedChange: (selected: boolean) => void;
}) {
  return (
    <li className="ingestion__file" data-selected={selected ? "" : undefined}>
      <Checkbox
        aria-label={`Select ${file.name}`}
        checked={selected}
        onCheckedChange={onSelectedChange}
      />
      <div className="ingestion__file-text">
        <strong className="ingestion__file-name">
          {file.name.replace(NAME_BREAKS, "$1\u200b")}
        </strong>
        <small className="ingestion__file-detail">
          {formatSize(file.size)} · {file.detail}
        </small>
        {file.status === "uploading" ? (
          <Progress
            hideLabel
            label={`Uploading ${file.name}`}
            value={file.progress}
          />
        ) : null}
      </div>
    </li>
  );
}

function SectionCard({
  files,
  onSelect,
  section,
  selected,
}: {
  files: StudyFile[];
  /** Ticks or unticks these files. */
  onSelect: (ids: string[], on: boolean) => void;
  section: FileSection;
  selected: ReadonlySet<string>;
}) {
  const all = files.length > 0 && files.every((f) => selected.has(f.id));
  return (
    <Card
      className="ingestion__section"
      footer={
        <div className="ingestion__section-body">
          {files.length ? (
            <ul className="ingestion__files">
              {files.map((f) => (
                <FileRowView
                  file={f}
                  key={f.id}
                  onSelectedChange={(on) => onSelect([f.id], on)}
                  selected={selected.has(f.id)}
                />
              ))}
            </ul>
          ) : (
            <Text as="p" className="ingestion__empty" variant="small">
              No files yet. Add them above.
            </Text>
          )}
          {files.length > 1 ? (
            <div className="ingestion__section-actions">
              <Button
                onClick={() =>
                  onSelect(
                    files.map((f) => f.id),
                    !all
                  )
                }
                variant="no-border-text"
              >
                {all ? "Select none" : `Select all (${files.length})`}
              </Button>
            </div>
          ) : null}
        </div>
      }
      title={section.title}
    >
      {section.copy}
    </Card>
  );
}

/** What Pretext pulled out of the study results, counted from the list. */
function extractedSummary(state: StudyState) {
  const rows = state.resultOrder.flatMap((id) => resultById.get(id) ?? []);
  const figures = rows.filter((row) => row.kind === "figure").length;
  const tables = rows.length - figures;
  const count = (n: number, word: string) =>
    `${n} ${word}${n === 1 ? "" : "s"}`;
  const found = [
    tables ? count(tables, "table") : "",
    figures ? count(figures, "figure") : "",
  ].filter(Boolean);
  return found.length
    ? `Pretext found ${found.join(" and ")}; review them in Results & Findings.`
    : "Review what Pretext found in Results & Findings.";
}

export function IngestionStage({
  project,
  state,
  update,
}: {
  project: string;
  state: StudyState;
  update: UpdateStudy;
}) {
  useUploadSimulation(state, update);
  const { toast } = useToast();
  const selection = useFileSelection(state.files);
  // Files from the one drop zone, each into the section it was said to be.
  const addSorted = (sorted: Sorted[]) => {
    const categories = [...new Set(sorted.map(({ category }) => category))];
    posthog.capture("documents_added", {
      categories,
      document_count: sorted.length,
    });
    update((s) => ({
      ...s,
      files: [
        ...s.files,
        ...sorted.map(({ category, file }) => ({
          category,
          detail: "Queued",
          id: crypto.randomUUID(),
          name: file.name,
          progress: 0,
          size: file.size,
          status: "uploading" as const,
        })),
      ],
    }));
    const into = fileSections
      .map((section) => ({
        n: sorted.filter((x) => x.category === section.id).length,
        title: section.title,
      }))
      .filter(({ n }) => n > 0)
      .map(({ n, title }) => `${n} to ${title}`)
      .join(", ");
    toast(
      `Added ${sorted.length} ${sorted.length === 1 ? "file" : "files"}: ${into}.`
    );
  };
  const parsed = state.files.filter((f) => f.status === "parsed").length;
  const failed = state.files.filter((f) => f.status === "error").length;
  return (
    <div className="ingestion">
      <header className="stage-head">
        <Text variant="h1">Project setup</Text>
        <Text variant="lead">
          Upload your study data in four short steps. Pretext reads every table
          and figure as it arrives.
        </Text>
        <div className="stage-head__badges">
          {/* Green, as a parsed file's tick is: done. Blue is kept for the
              stage you're on. */}
          {parsed ? (
            <Badge variant="success">
              {parsed} {parsed === 1 ? "document" : "documents"} parsed
            </Badge>
          ) : null}
          {uploading(state) ? <Badge variant="info">Uploading…</Badge> : null}
          {failed ? (
            <Badge variant="error">
              {failed} failed {failed === 1 ? "upload" : "uploads"}
            </Badge>
          ) : null}
        </div>
      </header>
      <StudyDigest project={project} state={state} />
      {state.done[0] ? (
        <Card title="Every required document is in">
          {`${extractedSummary(state)} You can still add files here.`}
        </Card>
      ) : null}
      <IngestionGuide
        onAdd={addSorted}
        project={project}
        state={state}
        update={update}
      />
      {state.files.length ? (
        <section aria-label="Your documents" className="ingestion__documents">
          <Text as="h2" variant="h4">
            Your documents
          </Text>
          <div className="ingestion__grid">
            {fileSections
              .filter((section) =>
                state.files.some((f) => f.category === section.id)
              )
              .map((section) => (
                <SectionCard
                  files={state.files.filter((f) => f.category === section.id)}
                  key={section.id}
                  onSelect={selection.select}
                  section={section}
                  selected={selection.ids}
                />
              ))}
          </div>
        </section>
      ) : null}
      <StageAsk
        chapterId="ingestion"
        placeholder="Ask about this step, e.g. what counts as study context?"
      />
      <FileActions
        clear={selection.clear}
        selected={selection.selected}
        update={update}
      />
    </div>
  );
}
