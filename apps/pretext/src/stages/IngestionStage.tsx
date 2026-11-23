import Cancel01Icon from "@hugeicons-pro/core-stroke-sharp/Cancel01Icon";
import Delete02Icon from "@hugeicons-pro/core-stroke-sharp/Delete02Icon";
import FolderCloudIcon from "@hugeicons-pro/core-stroke-sharp/FolderCloudIcon";
import RefreshIcon from "@hugeicons-pro/core-stroke-sharp/RefreshIcon";
import { useEffect, useState } from "react";
import { Badge } from "../kit/Badge";
import { Button } from "../kit/Button";
import { Card } from "../kit/Card";
import { Checkbox } from "../kit/Checkbox";
import { Dialog } from "../kit/Dialog";
import { Progress } from "../kit/Progress";
import { Text } from "../kit/Text";
import { Textarea } from "../kit/Textarea";
import { useToast } from "../kit/Toast";
import { Upload } from "../kit/Upload";
import { Glyph } from "./Glyph";
import {
  type FileSection,
  fileSections,
  formatSize,
  type StudyFile,
} from "./studyData";
import { type StudyState, type UpdateStudy, uploading } from "./useStudy";
import "./IngestionStage.css";
import { Label } from "../kit/Label";

/** Break long file names after _ . or -, not mid-word: each gets a zero-width space after it. */
const NAME_BREAKS = /([_.-])/g;

const MAX_BYTES = 50 * 1_048_576;
const TICK_MS = 280;
const STEP = 18;
const ACCEPT = ".docx,.doc,.rtf,.pdf,.txt,.png,.jpg,.jpeg";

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
  onRemove,
  onRetry,
}: {
  file: StudyFile;
  selected: boolean;
  onSelectedChange: (selected: boolean) => void;
  onRemove: () => void;
  onRetry: () => void;
}) {
  return (
    <li className="ingestion__file">
      <Checkbox
        aria-label={`Select ${file.name}`}
        checked={selected}
        onCheckedChange={onSelectedChange}
      />
      <div className="ingestion__file-text">
        <strong className="ingestion__file-name">
          {file.name.replace(NAME_BREAKS, "$1​")}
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
      <div className="ingestion__file-actions">
        {file.status === "error" && file.size <= MAX_BYTES ? (
          <Button
            aria-label={`Retry ${file.name}`}
            leadingIcon={<Glyph icon={RefreshIcon} />}
            onClick={onRetry}
            variant="no-border"
          >
            Retry
          </Button>
        ) : null}
        {/* Removing is offered once the file is picked, not on every row. */}
        {selected ? (
          <Button
            aria-label={`Remove ${file.name}`}
            leadingIcon={<Glyph icon={Cancel01Icon} />}
            onClick={onRemove}
            variant="no-border-danger"
          />
        ) : null}
      </div>
    </li>
  );
}

function SectionCard({
  section,
  files,
  update,
}: {
  section: FileSection;
  files: StudyFile[];
  update: UpdateStudy;
}) {
  const { toast } = useToast();
  const [selected, setSelected] = useState<string[]>([]);
  const add = (chosen: File[]) => {
    update((s) => ({
      ...s,
      files: [
        ...s.files,
        ...chosen.map((f) => ({
          category: section.id,
          detail: "Queued",
          id: crypto.randomUUID(),
          name: f.name,
          progress: 0,
          size: f.size,
          status: "uploading" as const,
        })),
      ],
    }));
    toast(
      `${chosen.length} ${chosen.length === 1 ? "file" : "files"} added to ${section.title}.`
    );
  };
  const remove = (file: StudyFile) => {
    update((s) => ({ ...s, files: s.files.filter((f) => f.id !== file.id) }));
    toast(`Removed ${file.name}.`, {
      actionLabel: "Undo",
      onAction: () => update((s) => ({ ...s, files: [...s.files, file] })),
    });
  };
  const retry = (file: StudyFile) =>
    update((s) => ({
      ...s,
      files: s.files.map((f) =>
        f.id === file.id
          ? { ...f, detail: "Retrying…", progress: 0, status: "uploading" }
          : f
      ),
    }));
  const selectedFiles = files.filter((file) => selected.includes(file.id));
  const deleteSelected = () => {
    const ids = new Set(selectedFiles.map((file) => file.id));
    update((s) => ({
      ...s,
      files: s.files.filter((file) => !ids.has(file.id)),
    }));
    setSelected([]);
    toast(
      `Removed ${selectedFiles.length} ${selectedFiles.length === 1 ? "file" : "files"}.`
    );
  };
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
                  onRemove={() => remove(f)}
                  onRetry={() => retry(f)}
                  onSelectedChange={(checked) =>
                    setSelected((current) =>
                      checked
                        ? [...new Set([...current, f.id])]
                        : current.filter((id) => id !== f.id)
                    )
                  }
                  selected={selected.includes(f.id)}
                />
              ))}
            </ul>
          ) : (
            <Text as="p" className="ingestion__empty" variant="small">
              No files yet.
            </Text>
          )}
          <Upload
            accept={ACCEPT}
            label={`Upload files to ${section.title}`}
            multiple
            onFilesSelected={add}
            showFileNames={false}
          >
            Click to upload or drag and drop
          </Upload>
          <Label>DOCX, RTF, text-only PDF or images · up to 50 MB</Label>
          <div className="ingestion__section-actions">
            <Button
              leadingIcon={<Glyph icon={FolderCloudIcon} />}
              onClick={() =>
                toast("SharePoint is not connected in this demo.", {
                  actionLabel: "Use sample file",
                  onAction: () =>
                    add([
                      new File(
                        ["sample"],
                        `SharePoint_${section.id}_export.docx`
                      ),
                    ]),
                })
              }
              variant="ghost"
            >
              Import from SharePoint
            </Button>
            {selectedFiles.length ? (
              <Button
                leadingIcon={<Glyph icon={Delete02Icon} />}
                onClick={deleteSelected}
                variant="no-border-danger"
              >
                Delete selected ({selectedFiles.length})
              </Button>
            ) : null}
            {files.length > 1 ? (
              <Dialog
                confirmLabel="Remove all"
                description={`All ${files.length} files in ${section.title} will be removed from this study.`}
                onConfirm={() => {
                  update((s) => ({
                    ...s,
                    files: s.files.filter((f) => f.category !== section.id),
                  }));
                  toast(`Cleared ${section.title}.`);
                }}
                title={`Remove all files from ${section.title}?`}
                trigger={
                  <Button
                    leadingIcon={<Glyph icon={Delete02Icon} />}
                    variant="no-border-danger"
                  >
                    Remove all ({files.length})
                  </Button>
                }
              />
            ) : null}
          </div>
        </div>
      }
      title={section.title}
    >
      {section.copy}
    </Card>
  );
}

export function IngestionStage({
  state,
  update,
}: {
  state: StudyState;
  update: UpdateStudy;
}) {
  useUploadSimulation(state, update);
  const parsed = state.files.filter((f) => f.status === "parsed").length;
  const failed = state.files.filter((f) => f.status === "error").length;
  return (
    <div className="ingestion">
      <header className="stage-head">
        <Text variant="h1">Data Ingestion</Text>
        <Text variant="lead">
          Upload the study documentation. Pretext extracts and parses the
          tables, figures and listings automatically.
        </Text>
        <div className="stage-head__badges">
          {/* Green, as a parsed file's tick is: done. Blue is kept for the
              stage you're on. */}
          <Badge variant="success">
            {parsed} {parsed === 1 ? "document" : "documents"} parsed
          </Badge>
          {uploading(state) ? <Badge variant="info">Uploading…</Badge> : null}
          {failed ? (
            <Badge variant="error">
              {failed} failed {failed === 1 ? "upload" : "uploads"}
            </Badge>
          ) : null}
          {state.done[0] ? <Badge variant="current-stage-complete" /> : null}
        </div>
      </header>
      {state.done[0] ? (
        <Card title="Current stage complete">
          Every required document is in. Pretext found 5 tables and 7 figures;
          review them in Results &amp; Findings. You can still add files here.
        </Card>
      ) : null}
      <div className="ingestion__grid">
        {fileSections.map((section) => (
          <SectionCard
            files={state.files.filter((f) => f.category === section.id)}
            key={section.id}
            section={section}
            update={update}
          />
        ))}
      </div>
      <Card title="Additional Instruction">
        <Text>
          Provide any other context, instructions, or guidance that should be
          relied on for this manuscript.
        </Text>
        <Textarea
          description="Anything the parser or the drafting assistant should know about this study."
          label="Additional instructions"
          onValueChange={(notes) => update((s) => ({ ...s, notes }))}
          placeholder="e.g. Report IC50 values in nM throughout."
          rows={3}
          showLabel
          value={state.notes}
        />
      </Card>
    </div>
  );
}
