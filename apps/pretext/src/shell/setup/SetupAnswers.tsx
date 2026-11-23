import ArrowUp02Icon from "@hugeicons-pro/core-stroke-sharp/ArrowUp02Icon";
import Cancel01Icon from "@hugeicons-pro/core-stroke-sharp/Cancel01Icon";
import Tick02Icon from "@hugeicons-pro/core-stroke-sharp/Tick02Icon";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { Button } from "../../kit/Button";
import { Checkbox } from "../../kit/Checkbox";
import { Input } from "../../kit/Input";
import { Progress } from "../../kit/Progress";
import { Select } from "../../kit/Select";
import { Textarea } from "../../kit/Textarea";
import { Upload } from "../../kit/Upload";
import type { FindingStatus } from "../../stages/useStudy";
import { AppIcon } from "../AppIcon";
import {
  CHAPTER_TYPES,
  type DraftingAnswer,
  proposedFindings,
  proposedTopics,
  type SetupFile,
  type Step,
  VOICES,
} from "./setupScript";

/** How long a file takes to "read", so the parsing is seen happening. */
const PARSE_MS = 1400;

type Answer = (value: unknown) => void;

/** Typed answers: one line, or a paragraph; Enter sends a line. */
export function TextAnswer({
  check,
  onAnswer,
  step,
}: {
  check?: (value: string) => string | null;
  onAnswer: Answer;
  step: Step;
}) {
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    form.current?.querySelector<HTMLElement>("input, textarea")?.focus();
  }, []);
  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    const value = draft.trim();
    const problem = check?.(value) ?? null;
    setError(problem);
    if (value && !problem) {
      onAnswer(value);
    }
  };
  return (
    <form className="setup__form" noValidate onSubmit={submit} ref={form}>
      {step.multiline ? (
        <Textarea
          label={step.label}
          onValueChange={setDraft}
          placeholder={step.placeholder}
          rows={3}
          value={draft}
        />
      ) : (
        <Input
          error={error}
          label={step.label}
          onValueChange={setDraft}
          placeholder={step.placeholder}
          value={draft}
          variant="text-field"
        />
      )}
      {step.skippable ? (
        <Button onClick={() => onAnswer(null)} variant="no-border-text">
          Skip
        </Button>
      ) : null}
      <Button
        aria-label="Send"
        disabled={!draft.trim()}
        leadingIcon={<AppIcon icon={ArrowUp02Icon} />}
        type="submit"
        variant="ghost"
      />
    </form>
  );
}

export function ChoiceAnswer({
  onAnswer,
  step,
}: {
  onAnswer: Answer;
  step: Step;
}) {
  return (
    <div className="setup__choices">
      {(step.choices ?? []).map((choice) => (
        <Button key={choice} onClick={() => onAnswer(choice)} variant="ghost">
          {choice}
        </Button>
      ))}
    </div>
  );
}

const readDetail = (step: Step, index: number) => {
  if (step.fileCategory === "context") {
    return "Protocol recognised";
  }
  return index === 0 ? "Parsed 5 tables, 7 figures" : "Parsed 2 tables";
};

/** Files dropped in, shown being read, then sent when they're all read. */
export function UploadAnswer({
  onAnswer,
  step,
}: {
  onAnswer: Answer;
  step: Step;
}) {
  const [files, setFiles] = useState<SetupFile[]>([]);
  const [reading, setReading] = useState(false);
  useEffect(() => {
    if (!reading) {
      return;
    }
    const timer = window.setTimeout(() => setReading(false), PARSE_MS);
    return () => window.clearTimeout(timer);
  }, [reading]);
  const add = (picked: File[]) => {
    setFiles((was) => [
      ...was,
      ...picked.map((file, i) => ({
        detail: readDetail(step, was.length + i),
        name: file.name,
        size: file.size,
      })),
    ]);
    setReading(true);
  };
  return (
    <div className="setup__upload">
      <Upload
        accept=".doc,.docx,.rtf,.pdf,.png,.jpg,.jpeg"
        hint="DOCX, RTF, PDF or images, up to 50 MB"
        label={`Upload ${step.label.toLowerCase()}`}
        multiple
        onFilesSelected={add}
        showFileNames={false}
      >
        Click to upload or drag and drop
      </Upload>
      {files.length ? (
        <ul className="setup__files">
          {files.map((file) => (
            <li key={file.name}>
              <span>{file.name}</span>
              {reading ? (
                <Progress hideLabel label={`Reading ${file.name}`} />
              ) : (
                <span className="setup__file-detail">
                  <AppIcon icon={Tick02Icon} /> {file.detail}
                </span>
              )}
            </li>
          ))}
        </ul>
      ) : null}
      <div className="setup__choices">
        {step.skippable ? (
          <Button onClick={() => onAnswer(null)} variant="no-border-text">
            Skip for now
          </Button>
        ) : null}
        <Button onClick={() => onAnswer("sample")} variant="ghost">
          Use the sample files
        </Button>
        <Button
          disabled={!files.length || reading}
          onClick={() => onAnswer(files)}
          variant="ghost"
        >
          {reading ? "Reading…" : "Continue"}
        </Button>
      </div>
    </div>
  );
}

/** The drafted findings, each approved or rejected right here. */
export function FindingsAnswer({ onAnswer }: { onAnswer: Answer }) {
  const findings = proposedFindings();
  const [decided, setDecided] = useState<Record<string, FindingStatus>>({});
  const decide = (id: string, status: FindingStatus) =>
    setDecided((was) => ({ ...was, [id]: status }));
  return (
    <div className="setup__cards">
      {findings.map((f) => (
        <article className="setup__card" data-status={decided[f.id]} key={f.id}>
          <span className="setup__card-label">{f.label}</span>
          <p>{f.text}</p>
          <div className="setup__choices">
            <Button
              aria-pressed={decided[f.id] === "rejected"}
              leadingIcon={<AppIcon icon={Cancel01Icon} />}
              onClick={() => decide(f.id, "rejected")}
              variant="ghost-danger"
            >
              Reject
            </Button>
            <Button
              aria-pressed={decided[f.id] === "approved"}
              leadingIcon={<AppIcon icon={Tick02Icon} />}
              onClick={() => decide(f.id, "approved")}
              variant="ghost-positive"
            >
              Approve
            </Button>
          </div>
        </article>
      ))}
      <div className="setup__choices">
        <Button
          onClick={() =>
            onAnswer(
              Object.fromEntries(findings.map((f) => [f.id, "approved"]))
            )
          }
          variant="no-border-text"
        >
          Approve all
        </Button>
        <Button
          disabled={Object.keys(decided).length < findings.length}
          onClick={() => onAnswer(decided)}
          variant="ghost"
        >
          Continue
        </Button>
      </div>
    </div>
  );
}

/** Proposed topics as a checklist; the first two start ticked. */
export function TopicsAnswer({ onAnswer }: { onAnswer: Answer }) {
  const topics = proposedTopics();
  const [kept, setKept] = useState<string[]>(
    topics.slice(0, 2).map((t) => t.id)
  );
  const toggle = (id: string, on: boolean) =>
    setKept((was) => (on ? [...was, id] : was.filter((k) => k !== id)));
  return (
    <div className="setup__cards">
      <ul className="setup__topics">
        {topics.map((t) => (
          <li key={t.id}>
            <Checkbox
              checked={kept.includes(t.id)}
              onCheckedChange={(on) => toggle(t.id, on)}
            >
              {t.title}
            </Checkbox>
            <span className="setup__topic-note">{t.description}</span>
          </li>
        ))}
      </ul>
      <div className="setup__choices">
        <Button
          disabled={!kept.length}
          onClick={() => onAnswer(kept)}
          variant="ghost"
        >
          Keep {kept.length} {kept.length === 1 ? "topic" : "topics"}
        </Button>
      </div>
    </div>
  );
}

/** Several questions at once: the drafting choices, as one small form. */
export function FormAnswer({ onAnswer }: { onAnswer: Answer }) {
  const [value, setValue] = useState<DraftingAnswer>({
    chapterType: CHAPTER_TYPES[0].value,
    institution: "",
    voice: VOICES[0].value,
  });
  return (
    <form
      className="setup__fieldset"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        onAnswer({ ...value, institution: value.institution.trim() });
      }}
    >
      <Select
        label="Chapter type"
        onValueChange={(chapterType) => setValue({ ...value, chapterType })}
        options={CHAPTER_TYPES.map(({ label, value: v }) => ({
          label,
          value: v,
        }))}
        showLabel
        value={value.chapterType}
      />
      <Select
        label="Voice"
        onValueChange={(voice) => setValue({ ...value, voice })}
        options={VOICES.map(({ label, value: v }) => ({ label, value: v }))}
        showLabel
        value={value.voice}
      />
      <Input
        label="Institution (optional)"
        onValueChange={(institution) => setValue({ ...value, institution })}
        placeholder="e.g. University of Leeds"
        showLabel
        value={value.institution}
        variant="text-field"
      />
      <div className="setup__choices">
        <Button type="submit" variant="ghost">
          Save choices
        </Button>
      </div>
    </form>
  );
}
