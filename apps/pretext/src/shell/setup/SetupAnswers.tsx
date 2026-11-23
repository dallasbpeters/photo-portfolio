import Cancel01Icon from "@hugeicons-pro/core-stroke-sharp/Cancel01Icon";
import Tick02Icon from "@hugeicons-pro/core-stroke-sharp/Tick02Icon";
import { useEffect, useRef, useState } from "react";
import { Button } from "../../kit/Button";
import { Checkbox } from "../../kit/Checkbox";
import { Input } from "../../kit/Input";
import { Progress } from "../../kit/Progress";
import { Upload } from "../../kit/Upload";
import type { FindingStatus } from "../../stages/useStudy";
import { AppIcon } from "../AppIcon";
import { ATTACH_EVENT } from "./SetupComposer";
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
  // Files from the chat bar's + land here, as if dropped in.
  const addRef = useRef(add);
  addRef.current = add;
  useEffect(() => {
    const take = (event: Event) =>
      addRef.current((event as CustomEvent<File[]>).detail);
    window.addEventListener(ATTACH_EVENT, take);
    return () => window.removeEventListener(ATTACH_EVENT, take);
  }, []);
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
          <span className="setup__card-head">
            <span className="setup__card-label">{f.label}</span>
            {decided[f.id] ? (
              <span className="setup__card-status">
                <AppIcon
                  icon={
                    decided[f.id] === "approved" ? Tick02Icon : Cancel01Icon
                  }
                />
                {decided[f.id] === "approved" ? "Approved" : "Rejected"}
              </span>
            ) : null}
          </span>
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
        {/* Any decision is enough to go on: the rest stay pending, for
            Results & Findings. */}
        <Button
          disabled={Object.keys(decided).length === 0}
          onClick={() => onAnswer(decided)}
          variant="ghost"
        >
          {Object.keys(decided).length < findings.length
            ? `Continue, ${findings.length - Object.keys(decided).length} left pending`
            : "Continue"}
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
const CLOSING_BRACKET = /\)$/;

/** How each drafting option reads as a card: a short name, then a note. */
const CHAPTER_TEXT = Object.fromEntries(
  CHAPTER_TYPES.map(({ label, value }) => {
    const [name = label, note = ""] = label.split(" (");
    return [value, { name, note: note.replace(CLOSING_BRACKET, "") }];
  })
);
const VOICE_TEXT: Record<string, { name: string; note: string }> = {
  "first-person": { name: "\u201cI\u201d", note: "First person" },
  "first-plural": { name: "\u201cwe\u201d", note: "First person plural" },
  passive: { name: "\u201cthis study\u201d", note: "Passive, the default" },
};

/** One choice as a row of cards, a radio group underneath. */
function OptionCards({
  legend,
  name,
  onChange,
  options,
  value,
}: {
  legend: string;
  name: string;
  onChange: (value: string) => void;
  options: { name: string; note: string; value: string }[];
  value: string;
}) {
  return (
    <fieldset className="setup__group">
      <legend className="setup__legend">{legend}</legend>
      <div className="setup__options">
        {options.map((o) => (
          <label className="setup__option" key={o.value}>
            <input
              checked={value === o.value}
              className="setup__option-input"
              name={name}
              onChange={() => onChange(o.value)}
              type="radio"
              value={o.value}
            />
            <span className="setup__option-name">
              {value === o.value ? <AppIcon icon={Tick02Icon} /> : null}
              {o.name}
            </span>
            {o.note ? (
              <span className="setup__option-note">{o.note}</span>
            ) : null}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function FormAnswer({ onAnswer }: { onAnswer: Answer }) {
  const [value, setValue] = useState<DraftingAnswer>({
    chapterType: CHAPTER_TYPES[0].value,
    institution: "",
    voice: VOICES[0].value,
  });
  return (
    <form
      className="setup__drafting"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        onAnswer({ ...value, institution: value.institution.trim() });
      }}
    >
      <OptionCards
        legend="Chapter type"
        name="chapterType"
        onChange={(chapterType) => setValue({ ...value, chapterType })}
        options={CHAPTER_TYPES.map(({ value: v }) => ({
          ...(CHAPTER_TEXT[v] ?? { name: v, note: "" }),
          value: v,
        }))}
        value={value.chapterType}
      />
      <OptionCards
        legend="Voice"
        name="voice"
        onChange={(voice) => setValue({ ...value, voice })}
        options={VOICES.map(({ label, value: v }) => ({
          ...(VOICE_TEXT[v] ?? { name: label, note: "" }),
          value: v,
        }))}
        value={value.voice}
      />
      <fieldset className="setup__group">
        <legend className="setup__legend">Institution, if any</legend>
        <Input
          label="Institution"
          onValueChange={(institution) => setValue({ ...value, institution })}
          placeholder="e.g. University of Leeds"
          value={value.institution}
          variant="text-field"
        />
      </fieldset>
      <div className="setup__choices">
        <Button type="submit" variant="ghost">
          Save choices
        </Button>
      </div>
    </form>
  );
}
