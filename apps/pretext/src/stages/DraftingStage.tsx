import AiMagicIcon from "@hugeicons-pro/core-stroke-sharp/AiMagicIcon";
import Download04Icon from "@hugeicons-pro/core-stroke-sharp/Download04Icon";
import Edit02Icon from "@hugeicons-pro/core-stroke-sharp/Edit02Icon";
import FloppyDiskIcon from "@hugeicons-pro/core-stroke-sharp/FloppyDiskIcon";
import NoteEditIcon from "@hugeicons-pro/core-stroke-sharp/NoteEditIcon";
import Sent02Icon from "@hugeicons-pro/core-stroke-sharp/Sent02Icon";
import Share08Icon from "@hugeicons-pro/core-stroke-sharp/Share08Icon";
import { useEffect, useState } from "react";
import { Badge } from "../kit/Badge";
import { Button } from "../kit/Button";
import {
  ButtonGroup,
  ButtonGroupItem,
  LinkedFigureIcon,
  ResetIcon,
} from "../kit/ButtonGroup";
import { Card } from "../kit/Card";
import { Dialog } from "../kit/Dialog";
import { Link } from "../kit/Link";
import { Tabs } from "../kit/Tabs";
import { Tag } from "../kit/Tag";
import { Text } from "../kit/Text";
import { Textarea } from "../kit/Textarea";
import { useToast } from "../kit/Toast";
import { Glyph } from "./Glyph";
import { SkeletonRows, StageLocked } from "./StageParts";
import {
  aiDrafts,
  DRAFTED_WORDS,
  keyFindings,
  manuscriptSections,
  type SectionId,
  wordCount,
} from "./studyData";
import {
  draftedSections,
  type StudyState,
  setDone,
  stageBlocker,
  type UpdateStudy,
} from "./useStudy";
import "./DraftingStage.css";

const AI_MS = 900;
const icon = (svg: typeof FloppyDiskIcon) => <Glyph icon={svg} />;

const manuscriptText = (project: string, state: StudyState) =>
  [
    `${project} · Journal Article`,
    ...manuscriptSections.map(
      (m) => `\n${m.title.toUpperCase()}\n\n${state.sections[m.id]}`
    ),
  ].join("\n");

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

function Submitted({
  project,
  state,
  update,
}: {
  project: string;
  state: StudyState;
  update: UpdateStudy;
}) {
  const words = manuscriptSections.reduce(
    (n, m) => n + wordCount(state.sections[m.id]),
    0
  );
  return (
    <Card
      footer={
        <div className="stage-actions">
          <Link href="#/dashboard">Back to your projects</Link>
          <Button
            leadingIcon={icon(Edit02Icon)}
            onClick={() =>
              update((s) => ({ ...setDone(s, 4, false), submitted: false }))
            }
            variant="secondary"
          >
            Reopen draft
          </Button>
        </div>
      }
      title={
        <span className="drafting__done-title">
          <span>Manuscript submitted for co-author review</span>
          <Badge variant="current-stage-complete" />
        </span>
      }
      variant="border-left-primary"
    >
      {`${project}: ${manuscriptSections.length} sections, ${words} words, ${state.links.length} linked passages. Co-authors were notified and comments will appear under Reviewer Response.`}
    </Card>
  );
}

function SectionEditor({
  id,
  title,
  state,
  update,
}: {
  id: SectionId;
  title: string;
  state: StudyState;
  update: UpdateStudy;
}) {
  const { toast } = useToast();
  const [generating, setGenerating] = useState(false);
  useEffect(() => {
    if (!generating) {
      return;
    }
    const timer = window.setTimeout(() => {
      update((s) => ({
        ...s,
        sections: { ...s.sections, [id]: aiDrafts[id] },
      }));
      setGenerating(false);
      toast(`${title} drafted. Check it against your findings before use.`);
    }, AI_MS);
    return () => window.clearTimeout(timer);
  }, [generating, id, title, toast, update]);
  const text = state.sections[id];
  const words = wordCount(text);
  const set = (value: string) =>
    update((s) => ({ ...s, sections: { ...s.sections, [id]: value } }));
  const interpretations = keyFindings
    .map((f) => state.interpretations[f.id])
    .filter(Boolean);
  return (
    <div className="drafting__editor">
      <div className="drafting__editor-head">
        <Tag variant={words >= DRAFTED_WORDS ? "reviewed" : "not-reviewed"}>
          {words >= DRAFTED_WORDS ? "Drafted" : "Not drafted"}
        </Tag>
        <div className="stage-actions">
          <Button
            disabled={generating}
            leadingIcon={icon(AiMagicIcon)}
            onClick={() => setGenerating(true)}
            variant="secondary"
          >
            {text ? "Redraft with AI" : "Draft with AI"}
          </Button>
          {id === "discussion" ? (
            <Button
              disabled={!interpretations.length}
              leadingIcon={icon(NoteEditIcon)}
              onClick={() => {
                set([text, ...interpretations].filter(Boolean).join("\n\n"));
                toast(
                  `${interpretations.length} interpretation(s) inserted from Full Text Review.`
                );
              }}
              variant="no-border"
            >
              Insert interpretations
            </Button>
          ) : null}
        </div>
      </div>
      {generating ? (
        <SkeletonRows label={`Drafting ${title}`} rows={3} />
      ) : (
        <Textarea
          description={`${words} words · a section counts as drafted at ${DRAFTED_WORDS}`}
          label={title}
          onValueChange={set}
          placeholder={`Write the ${title.toLowerCase()}…`}
          rows={9}
          showLabel
          value={text}
        />
      )}
    </div>
  );
}

export function DraftingStage({
  project,
  state,
  update,
}: {
  project: string;
  state: StudyState;
  update: UpdateStudy;
}) {
  const { toast } = useToast();
  const [section, setSection] = useState<string>(manuscriptSections[0].id);
  const [saved, setSaved] = useState<string | null>(null);
  const drafted = draftedSections(state).length;
  const blocker = stageBlocker(state, 4);
  const head = (
    <header className="stage-head">
      <Text variant="h1">Manuscript Drafting</Text>
      <Text variant="lead">
        Compose the manuscript section by section from your findings and the
        evidence you linked.
      </Text>
      <div className="stage-head__badges">
        <Badge variant="info">
          {drafted} of {manuscriptSections.length} sections drafted
        </Badge>
        {saved ? <Badge variant="success">Saved {saved}</Badge> : null}
        {state.submitted ? <Badge variant="current-stage-complete" /> : null}
      </div>
    </header>
  );
  if (state.submitted) {
    return (
      <div className="drafting">
        {head}
        <Submitted project={project} state={state} update={update} />
      </div>
    );
  }
  if (!(state.done[3] || state.links.length)) {
    return (
      <div className="drafting">
        {head}
        <StageLocked needs={3} project={project}>
          Link evidence to at least one finding in Full Text Review before
          drafting.
        </StageLocked>
      </div>
    );
  }
  const save = () => {
    const time = new Date().toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
    });
    setSaved(time);
    toast(`Draft saved at ${time}.`);
  };
  const share = async () => {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      toast("Review link copied. Co-authors can comment but not edit.");
    } catch {
      toast(`Copy this review link: ${url}`, { timeout: 0 });
    }
  };
  return (
    <div className="drafting">
      {head}
      <div className="drafting__toolbar">
        <ButtonGroup label="Article actions">
          <ButtonGroupItem icon={icon(FloppyDiskIcon)} onClick={save}>
            Save draft
          </ButtonGroupItem>
          <ButtonGroupItem
            icon={icon(Download04Icon)}
            onClick={() => {
              download(
                `${project.replace(/\s+/g, "_")}_manuscript.txt`,
                manuscriptText(project, state)
              );
              toast("Manuscript exported as plain text.");
            }}
          >
            Export
          </ButtonGroupItem>
          <ButtonGroupItem icon={icon(Share08Icon)} onClick={share}>
            Share
          </ButtonGroupItem>
          <ButtonGroupItem
            icon={<LinkedFigureIcon />}
            onClick={() => {
              setSection("results");
              toast("Figures 1–5 and Tables 1–5 are linked to Results.");
            }}
          >
            Add Linked Figure
          </ButtonGroupItem>
          <ButtonGroupItem
            icon={<ResetIcon />}
            onClick={() => {
              const before = state.sections;
              update((s) => ({
                ...s,
                sections: { ...s.sections, [section]: "" },
              }));
              toast("Section cleared.", {
                actionLabel: "Undo",
                onAction: () => update((s) => ({ ...s, sections: before })),
              });
            }}
            tone="danger"
          >
            Clear section
          </ButtonGroupItem>
        </ButtonGroup>
        <Dialog
          confirmLabel="Submit"
          description={`All ${manuscriptSections.length} sections will be sent to your co-authors for review. You can reopen the draft afterwards.`}
          onConfirm={() => {
            update((s) => ({ ...setDone(s, 4, true), submitted: true }));
            toast("Manuscript submitted for co-author review.");
          }}
          title="Submit the manuscript?"
          trigger={
            <Button
              disabled={blocker !== null}
              leadingIcon={icon(Sent02Icon)}
              variant="positive"
            >
              Submit manuscript
            </Button>
          }
        />
      </div>
      {blocker ? (
        <Text className="drafting__hint" variant="small">
          {blocker}
        </Text>
      ) : null}
      <div className="drafting__tabs">
        <Tabs
          aria-label="Manuscript sections"
          onValueChange={setSection}
          tabs={manuscriptSections.map((m) => ({
            label: `${m.title}${wordCount(state.sections[m.id]) >= DRAFTED_WORDS ? " ✓" : ""}`,
            panel: (
              <SectionEditor
                id={m.id}
                state={state}
                title={m.title}
                update={update}
              />
            ),
            value: m.id,
          }))}
          value={section}
        />
      </div>
    </div>
  );
}
