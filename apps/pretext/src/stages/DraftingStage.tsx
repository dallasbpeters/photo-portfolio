import AiMagicIcon from "@hugeicons-pro/core-stroke-sharp/AiMagicIcon";
import ArrowRight01Icon from "@hugeicons-pro/core-stroke-sharp/ArrowRight01Icon";
import Download04Icon from "@hugeicons-pro/core-stroke-sharp/Download04Icon";
import Edit02Icon from "@hugeicons-pro/core-stroke-sharp/Edit02Icon";
import FloppyDiskIcon from "@hugeicons-pro/core-stroke-sharp/FloppyDiskIcon";
import Sent02Icon from "@hugeicons-pro/core-stroke-sharp/Sent02Icon";
import Share08Icon from "@hugeicons-pro/core-stroke-sharp/Share08Icon";
import { useState } from "react";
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
import { Tag } from "../kit/Tag";
import { Text } from "../kit/Text";
import { useToast } from "../kit/Toast";
import { AccordionStack } from "./AccordionStack";
import { type DraftView, manuscriptText } from "./DraftingPanels";
import { DraftingSetupView } from "./DraftingSetup";
import { downloadText } from "./downloadText";
import { Glyph } from "./Glyph";
import { ManuscriptView } from "./ManuscriptView";
import { StageLocked } from "./StageParts";
import { StageTip } from "./StudyTips";
import {
  aiDrafts,
  DRAFTED_WORDS,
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

const icon = (svg: typeof FloppyDiskIcon) => <Glyph icon={svg} />;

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
          <Button
            leadingIcon={icon(Edit02Icon)}
            onClick={() =>
              update((s) => ({ ...setDone(s, 4, false), submitted: false }))
            }
            variant="ghost"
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
    >
      {`${project}: ${manuscriptSections.length} sections, ${words} words, ${state.links.length} linked passages. Co-authors were notified and comments will appear under Reviewer Response.`}
    </Card>
  );
}

/** What each section is written from. */
const SECTION_SOURCES: Record<SectionId, string> = {
  discussion:
    "Key findings with an interpretation, set against the literature you linked.",
  introduction: "Your Study Context and the background topics you included.",
  methods: "The study design and analysis described in your Study Context.",
  results: "Every finding you included, with its tables and figures.",
  summary: "The Results and Discussion, once both are drafted.",
};

/**
 * The chapter's sections, one open at a time and all closed to begin with:
 * each says what it is written from and offers to generate or write it.
 */
function ManuscriptPlan({
  onView,
  state,
  update,
}: {
  onView: (view: DraftView) => void;
  state: StudyState;
  update: UpdateStudy;
}) {
  const { toast } = useToast();
  const generate = (id: SectionId, title: string) => {
    const before = state.sections[id];
    update((s) => ({ ...s, sections: { ...s.sections, [id]: aiDrafts[id] } }));
    toast(
      before
        ? `${title} regenerated. Your earlier text was replaced.`
        : `${title} drafted. Check it against your findings.`,
      before
        ? {
            actionLabel: "Undo",
            onAction: () =>
              update((s) => ({
                ...s,
                sections: { ...s.sections, [id]: before },
              })),
          }
        : undefined
    );
  };
  return (
    <div className="drafting__section">
      <Text as="h2" variant="h3">
        Thesis Chapter {state.setup.chapterNumber || "–"}
      </Text>
      <StageTip id="drafting-plan">
        Draft sections in any order. The Chapter Summary reads best once the
        Results and Discussion are drafted.
      </StageTip>
      <AccordionStack
        items={manuscriptSections.map((m) => {
          const words = wordCount(state.sections[m.id]);
          return {
            details: (
              <div className="drafting__section">
                <Text variant="small">{SECTION_SOURCES[m.id]}</Text>
                <div className="drafting__actions">
                  <Button
                    leadingIcon={icon(Edit02Icon)}
                    onClick={() => onView(m.id)}
                    variant="no-border-text"
                  >
                    {words ? "Open section" : "Write manually"}
                  </Button>
                  <Button
                    leadingIcon={icon(AiMagicIcon)}
                    onClick={() => generate(m.id, m.title)}
                    variant="ghost"
                  >
                    {words ? "Regenerate" : "Generate section"}
                  </Button>
                </div>
              </div>
            ),
            summary: (
              <Tag
                variant={words >= DRAFTED_WORDS ? "reviewed" : "not-reviewed"}
              >
                {words >= DRAFTED_WORDS ? "Drafted" : `${words} words`}
              </Tag>
            ),
            title: m.title,
            value: m.id,
          };
        })}
      />
      <div className="drafting__actions">
        <Button
          onClick={() => onView(manuscriptSections[0].id)}
          trailingIcon={icon(ArrowRight01Icon)}
        >
          Continue to manuscript
        </Button>
      </div>
    </div>
  );
}

export function DraftingStage({
  onView,
  project,
  state,
  update,
  view,
}: {
  onView: (view: DraftView) => void;
  project: string;
  state: StudyState;
  update: UpdateStudy;
  view: DraftView;
}) {
  const { toast } = useToast();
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
  if (view === "setup") {
    return <DraftingSetupView onView={onView} state={state} update={update} />;
  }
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
  if (view === "plan") {
    return (
      <div className="drafting">
        {head}
        <ManuscriptPlan onView={onView} state={state} update={update} />
      </div>
    );
  }
  const section = view;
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
              downloadText(
                `${project.replace(/\s+/g, "_")}_manuscript.txt`,
                manuscriptText(project, state)
              );
              toast("Manuscript exported as plain text.");
            }}
          >
            Export manuscript
          </ButtonGroupItem>
          <ButtonGroupItem icon={icon(Share08Icon)} onClick={share}>
            Share
          </ButtonGroupItem>
          <ButtonGroupItem
            icon={<LinkedFigureIcon />}
            onClick={() => {
              onView("results");
              toast("Figures 1–5 and Tables 1–5 are linked to Results.");
            }}
          >
            Add Linked Figure
          </ButtonGroupItem>
          {section === "references" ? null : (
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
          )}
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
      <StageTip id="drafting-section">
        Every section reads in order here. Start writing or Generate now on an
        empty section; Edit manuscript changes any of them.
      </StageTip>
      <ManuscriptView
        focus={section}
        onView={onView}
        state={state}
        update={update}
      />
    </div>
  );
}
