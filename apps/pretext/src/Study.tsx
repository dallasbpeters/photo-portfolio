import InfoIcon from "@hugeicons-pro/core-stroke-sharp/InfoIcon";
import { useEffect, useRef, useState } from "react";
import { Accordion } from "./kit/Accordion";
import { stages } from "./navigation";
import { ResearchStage } from "./ResearchStage";
import { EvidencePanel, evidenceFindings } from "./stages/EvidenceFindings";
import type { ReviewItem } from "./stages/FullTextLibrary";
import { Glyph } from "./stages/Glyph";
import { PaperToolbar } from "./stages/PaperToolbar";
import { ResultsStage } from "./stages/ResultsStage";
import { ScreeningProgressPanel } from "./stages/ScreeningProgressPanel";
import { ScreeningStage } from "./stages/ScreeningStage";
import { StageStepper, useFoldedStages } from "./stages/StageStepper";
import { StudyLeftPanel, StudyRightPanel } from "./stages/StudyPanels";
import { STAGE_TIPS, StudyTips } from "./stages/StudyTips";
import { useStudy } from "./stages/useStudy";
import "./stages/Study.css";

const NARROW = "(max-width: 760px)";
/** Scroll past this and the strip contracts; back above the lower mark, it opens. */
const CONTRACT_AT = 80;
const EXPAND_AT = 8;

/** What to do on each stage, in the order of `stages`. */
const INSTRUCTIONS = [
  "Upload the Study Results and the Study Context: both are required. The SAP and supplemental files are optional but sharpen the extraction.",
  "Check every parsed result against the source tables, resolve the parsing issues, and mark the rest reviewed.",
  "Search the literature for each key finding, then shortlist or exclude each paper.",
  "Read each shortlisted paper, link the passages that support or contradict a key finding, and draft how your results compare.",
  "Draft each manuscript section, then submit the manuscript for co-author review.",
];

function isNarrow() {
  try {
    return window.matchMedia(NARROW).matches;
  } catch {
    return false;
  }
}

/** Whether the stage column has scrolled far enough to contract the strip. */
function useScrolledPast(
  ref: React.RefObject<HTMLElement | null>,
  stage: number
) {
  const [past, setPast] = useState(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: Changing stages can replace the scroll element behind the same ref.
  useEffect(() => {
    const scroller = ref.current;
    if (!scroller) {
      return;
    }
    // Two marks, not one: contracting changes the column's height, and a
    // single mark would let that change flip the strip back and forth.
    const onScroll = () =>
      setPast((was) =>
        was ? scroller.scrollTop > EXPAND_AT : scroller.scrollTop > CONTRACT_AT
      );
    onScroll();
    scroller.addEventListener("scroll", onScroll, { passive: true });
    return () => scroller.removeEventListener("scroll", onScroll);
  }, [ref, stage]);
  return past;
}

function StageInstructions({ stage }: { stage: number }) {
  const tips = STAGE_TIPS[stage];
  const instructionsTitle = tips
    ? `Instructions - Tips for ${stages[stage][0]}`
    : "Instructions";
  return (
    <Accordion
      className="study__instructions"
      defaultValue={tips ? [] : ["instructions"]}
      items={[
        {
          details: tips ? <StudyTips tips={tips} /> : INSTRUCTIONS[stage],
          leadingIcon: <Glyph icon={InfoIcon} />,
          summary: undefined,
          title: instructionsTitle,
          value: "instructions",
        },
      ]}
    />
  );
}

/**
 * One study. Across the top: the stage strip and the stage's instructions.
 * Below: extracted content on the left, the stage in the middle, the
 * stage's summary on the right. Scrolling the stage contracts the strip.
 */
export function Study({ project, stage }: { project: string; stage: number }) {
  const { state, update } = useStudy(project);
  const [leftOpen, setLeftOpen] = useState(() => !isNarrow());
  const [rightOpen, setRightOpen] = useState(() => !isNarrow());
  const [reviewItem, setReviewItem] = useState<ReviewItem>({
    id: "",
    tab: "papers",
  });
  const [selectedFinding, setSelectedFinding] = useState("");
  const findings = evidenceFindings(state);
  const finding =
    findings.find((f) => f.id === selectedFinding) ??
    findings.find((f) => f.resultId === "ra-4.15") ??
    findings[0];
  const [background, setBackground] = useState(() => !findings.length);
  const [topicId, setTopicId] = useState("");
  const topic =
    state.backgroundTopics.find((t) => t.id === topicId) ??
    state.backgroundTopics[0];
  const selectedTopic = background ? topic : finding;
  const scope = selectedTopic?.id ?? "project";
  const scopeName = selectedTopic?.title ?? project;
  const main = useRef<HTMLElement>(null);
  const scrolled = useScrolledPast(main, stage);
  const [folded, setFolded] = useFoldedStages();
  const contracted = folded || scrolled;
  const toggle = () => {
    if (contracted) {
      setFolded(false);
      main.current?.scrollTo({ behavior: "smooth", top: 0 });
      return;
    }
    setFolded(true);
  };

  return (
    <div className="study" data-contracted={contracted || undefined}>
      <div className="study__top">
        <StageStepper
          contracted={contracted}
          onToggle={toggle}
          project={project}
          stage={stage}
          state={state}
        />
        <StageInstructions key={stage} stage={stage} />
      </div>
      {stage === 3 && reviewItem.tab === "papers" && (
        <PaperToolbar
          key={reviewItem.id}
          onSelect={(id) => setReviewItem({ id, tab: "papers" })}
          selectedId={reviewItem.id}
          state={state}
          update={update}
        />
      )}
      {stage === 1 ? (
        <ResultsStage
          mainRef={main}
          project={project}
          state={state}
          update={update}
        />
      ) : (
        <div
          className={
            stage === 2 ? "study__body study__body--evidence" : "study__body"
          }
        >
          <div className="study__side study__side--left" data-open={leftOpen}>
            {stage === 2 ? (
              <EvidencePanel
                active={finding?.id ?? ""}
                findings={findings}
                onOpenChange={setLeftOpen}
                onSelect={(id) => {
                  setSelectedFinding(id);
                  main.current?.scrollTo({ top: 0 });
                  if (isNarrow()) {
                    setLeftOpen(false);
                    main.current?.focus();
                  }
                }}
                open={leftOpen}
                screening={{
                  background,
                  onBackground: setBackground,
                  onTopic: setTopicId,
                  state,
                  topicId: topic?.id,
                  update,
                }}
              />
            ) : (
              <StudyLeftPanel
                onOpenChange={setLeftOpen}
                onReviewItem={setReviewItem}
                open={leftOpen}
                project={project}
                reviewItem={reviewItem}
                stage={stage}
                state={state}
                update={update}
              />
            )}
          </div>
          <main className="study__main" ref={main} tabIndex={-1}>
            {stage === 2 ? (
              <ScreeningStage
                background={background}
                finding={finding}
                key={scope}
                project={project}
                scope={scope}
                scopeName={scopeName}
                state={state}
                topic={topic}
                update={update}
              />
            ) : (
              <ResearchStage
                project={project}
                reviewItem={reviewItem}
                stage={stage}
                state={state}
                update={update}
              />
            )}
          </main>
          <div className="study__side study__side--right" data-open={rightOpen}>
            {stage === 2 ? (
              <ScreeningProgressPanel
                key={scope}
                onOpenChange={setRightOpen}
                open={rightOpen}
                project={project}
                state={state}
                topicId={scope}
                topicName={scopeName}
                update={update}
              />
            ) : (
              <StudyRightPanel
                onOpenChange={setRightOpen}
                open={rightOpen}
                project={project}
                stage={stage}
                state={state}
                update={update}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
