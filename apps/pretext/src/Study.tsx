import BookOpen01Icon from "@hugeicons-pro/core-stroke-sharp/BookOpen01Icon";
import InfoIcon from "@hugeicons-pro/core-stroke-sharp/InfoIcon";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Accordion } from "./kit/Accordion";
import { Link } from "./kit/Link";
import { Tabs } from "./kit/Tabs";
import { Text } from "./kit/Text";
import { stages } from "./navigation";
import { ResearchStage } from "./ResearchStage";
import {
  DraftingNavPanel,
  DraftingStatusPanel,
  type DraftView,
} from "./stages/DraftingPanels";
import { EvidencePanel, evidenceFindings } from "./stages/EvidenceFindings";
import type { ReviewItem } from "./stages/FullTextLibrary";
import { Glyph } from "./stages/Glyph";
import { IngestionResultView } from "./stages/IngestionResultView";
import { PaperToolbar } from "./stages/PaperToolbar";
import { ResultsStage } from "./stages/ResultsStage";
import { ScreeningProgressPanel } from "./stages/ScreeningProgressPanel";
import { ScreeningStage } from "./stages/ScreeningStage";
import { StageStepper, useFoldedStages } from "./stages/StageStepper";
import { StudyLeftPanel, StudyRightPanel } from "./stages/StudyPanels";
import {
  hasGuidance,
  STAGE_TIPS,
  StageGuidance,
  StudyTips,
} from "./stages/StudyTips";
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
function useScrolledPast() {
  const [past, setPast] = useState(false);
  useEffect(() => {
    // Two marks, not one: contracting changes the page's height, and a
    // single mark would let that change flip the strip back and forth.
    const onScroll = () =>
      setPast((was) =>
        was ? window.scrollY > EXPAND_AT : window.scrollY > CONTRACT_AT
      );
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return past;
}

/**
 * Folding the strip shortens the page. On a page only a little taller than
 * the window, that pulls the scroll position back above the mark that
 * unfolds it, and the strip folds and unfolds in a loop. So while folded,
 * the page keeps the height the fold took, as room at its foot: its length
 * never changes, and neither does the scroll position.
 */
function useFoldRoom(
  root: React.RefObject<HTMLDivElement | null>,
  contracted: boolean
) {
  const openTop = useRef(0);
  useLayoutEffect(() => {
    const study = root.current;
    const body = study?.querySelector<HTMLElement>(".study__body");
    if (!(study && body)) {
      return;
    }
    if (!contracted) {
      study.style.removeProperty("--study-fold-room");
      openTop.current = body.offsetTop;
      return;
    }
    const room = Math.max(0, openTop.current - body.offsetTop);
    study.style.setProperty("--study-fold-room", `${room}px`);
  }, [root, contracted]);
}

/**
 * Keeps the side panels inside the window: each is as tall as the space from
 * where the columns start (or the top of the window, once scrolled past) down
 * to the bottom of the window, so its bottom edge always shows.
 */
function useSidePanelHeight(root: React.RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const study = root.current;
    if (!study) {
      return;
    }
    // Checked every frame: the strip above folds over a transition and the
    // page moves under it, and no one event reliably marks when that ends.
    // The write happens only when the height actually changes.
    let frame = 0;
    let last = "";
    const measure = () => {
      const body = study.querySelector(".study__body");
      if (body) {
        // The gutter, in pixels: the study is padded by it.
        const gutter = Number.parseFloat(getComputedStyle(study).paddingTop);
        // From where the columns start (or the window's top, once scrolled
        // past) to the window's bottom. The row grows to fit, so a short
        // middle column never pulls the panels up short.
        // The stage strip sticks to the window's top, so the panels stop
        // below it rather than sliding under.
        const strip =
          study.querySelector(".study__top")?.getBoundingClientRect().bottom ??
          0;
        const stuck = Math.max(0, Math.round(strip));
        const top = Math.max(body.getBoundingClientRect().top, stuck + gutter);
        const height = `${Math.round(Math.max(240, window.innerHeight - gutter - top))}px`;
        const offset = `${stuck}px`;
        if (`${height} ${offset}` !== last) {
          last = `${height} ${offset}`;
          study.style.setProperty("--study-side-height", height);
          study.style.setProperty("--study-top-offset", offset);
        }
      }
      frame = requestAnimationFrame(measure);
    };
    measure();
    return () => cancelAnimationFrame(frame);
  }, [root]);
}

/** Names what opening the strip shows: this stage's tips. */
function InstructionsTitle({ stage }: { stage: number }) {
  return <>Tips for {stages[stage][0]}</>;
}

const SEEN_KEY = "pretext-tips-seen";

/** Stages whose tips the person has already closed once. */
function seenStages(): string[] {
  try {
    return JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]");
  } catch {
    return [];
  }
}

/**
 * The tips open by themselves on a first visit to a stage, so a newcomer
 * sees them; once closed they stay closed there, and reopen on a click.
 */
function useFirstVisitOpen(slug: string) {
  const [open] = useState(() => !seenStages().includes(slug));
  const onValueChange = (next: string[]) => {
    if (next.length === 0 && !seenStages().includes(slug)) {
      try {
        localStorage.setItem(SEEN_KEY, JSON.stringify([...seenStages(), slug]));
      } catch {
        // Without storage the tips simply open again next visit.
      }
    }
  };
  return { defaultValue: open ? ["instructions"] : [], onValueChange };
}

function StageInstructions({ stage }: { stage: number }) {
  const [, , slug] = stages[stage];
  const firstVisit = useFirstVisitOpen(slug);
  // Every stage takes its Tips and Watch out from the user manual.
  if (hasGuidance(slug)) {
    return (
      <Accordion
        className="study__instructions"
        {...firstVisit}
        items={[
          {
            details: <StageGuidance chapterId={slug} />,
            leadingIcon: <Glyph icon={InfoIcon} />,
            summary: (
              <Link className="study__manual-link" href={`#/help/${slug}`}>
                <Glyph icon={BookOpen01Icon} />
                Read more in the user manual
              </Link>
            ),
            title: <InstructionsTitle stage={stage} />,
            value: "instructions",
          },
        ]}
      />
    );
  }
  const tips = STAGE_TIPS[stage];
  return (
    <Accordion
      className="study__instructions"
      defaultValue={tips ? [] : ["instructions"]}
      items={[
        {
          details: tips ? <StudyTips tips={tips} /> : INSTRUCTIONS[stage],
          leadingIcon: <Glyph icon={InfoIcon} />,
          summary: undefined,
          title: <InstructionsTitle stage={stage} />,
          value: "instructions",
        },
      ]}
    />
  );
}

type StudyApi = ReturnType<typeof useStudy>;
type Finding = ReturnType<typeof evidenceFindings>[number];

interface StudySideLeftProps {
  draftView: DraftView;
  finding: Finding | undefined;
  findings: Finding[];
  onDraftView: (view: DraftView) => void;
  onOpenChange: (open: boolean) => void;
  onReviewItem: (item: ReviewItem) => void;
  onSelectFinding: (id: string) => void;
  /** Opens an extracted table or figure in the page (Project setup). */
  onView: (id: string) => void;
  open: boolean;
  project: string;
  reviewItem: ReviewItem;
  screening: React.ComponentProps<typeof EvidencePanel>["screening"];
  stage: number;
  state: StudyApi["state"];
  update: StudyApi["update"];
  viewing: string | null;
}

/** The left column: what the stage reads from. */
function StudySideLeft(props: StudySideLeftProps) {
  const { onOpenChange, open, project, stage, state } = props;
  if (stage === 2) {
    return (
      <EvidencePanel
        active={props.finding?.id ?? ""}
        findings={props.findings}
        onOpenChange={onOpenChange}
        onSelect={props.onSelectFinding}
        open={open}
        screening={props.screening}
      />
    );
  }
  if (stage === 4) {
    return (
      <DraftingNavPanel
        onOpenChange={onOpenChange}
        onView={props.onDraftView}
        open={open}
        project={project}
        state={state}
        update={props.update}
        view={props.draftView}
      />
    );
  }
  return (
    <StudyLeftPanel
      onOpenChange={onOpenChange}
      onReviewItem={props.onReviewItem}
      onView={props.onView}
      open={open}
      project={project}
      reviewItem={props.reviewItem}
      stage={stage}
      state={state}
      update={props.update}
      viewing={props.viewing}
    />
  );
}

interface StudySideRightProps {
  onOpenChange: (open: boolean) => void;
  open: boolean;
  project: string;
  scope: string;
  scopeName: string;
  stage: number;
  state: StudyApi["state"];
  update: StudyApi["update"];
}

/** The right column: the stage's summary. */
function StudySideRight(props: StudySideRightProps) {
  const { onOpenChange, open, project, stage, state, update } = props;
  if (stage === 2) {
    return (
      <ScreeningProgressPanel
        key={props.scope}
        onOpenChange={onOpenChange}
        open={open}
        project={project}
        state={state}
        topicId={props.scope}
        topicName={props.scopeName}
        update={update}
      />
    );
  }
  if (stage === 4) {
    return (
      <DraftingStatusPanel
        onOpenChange={onOpenChange}
        open={open}
        project={project}
        state={state}
        update={update}
      />
    );
  }
  return (
    <StudyRightPanel
      onOpenChange={onOpenChange}
      open={open}
      project={project}
      stage={stage}
      state={state}
      update={update}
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
  const [draftView, setDraftView] = useState<DraftView>("setup");
  const [selectedFinding, setSelectedFinding] = useState("");
  const allFindings = evidenceFindings(state);
  const groups = [...new Set(allFindings.map((f) => f.group))];
  const [group, setGroup] = useState("all");
  const findings =
    group === "all"
      ? allFindings
      : allFindings.filter((f) => f.group === group);
  const finding =
    findings.find((f) => f.id === selectedFinding) ??
    findings.find((f) => f.resultId === "ra-4.15") ??
    findings[0];
  const [background, setBackground] = useState(() => !allFindings.length);
  const [topicId, setTopicId] = useState("");
  const topic =
    state.backgroundTopics.find((t) => t.id === topicId) ??
    state.backgroundTopics[0];
  const selectedTopic = background ? topic : finding;
  const scope = selectedTopic?.id ?? "project";
  const scopeName = selectedTopic?.title ?? project;
  const main = useRef<HTMLElement>(null);
  const scrolled = useScrolledPast();
  const root = useRef<HTMLDivElement>(null);
  useSidePanelHeight(root);
  const [folded, setFolded] = useFoldedStages();
  const contracted = folded || scrolled;
  useFoldRoom(root, contracted);
  const toggle = () => {
    if (contracted) {
      setFolded(false);
      window.scrollTo({ behavior: "smooth", top: 0 });
      return;
    }
    setFolded(true);
  };
  const showDraftView = (view: DraftView) => {
    setDraftView(view);
    window.scrollTo({ top: 0 });
  };
  // A table or figure opened from Extracted Content (Project setup).
  const [viewing, setViewing] = useState<string | null>(null);
  // Coming back to Project setup shows the steps, not the last table.
  useEffect(() => {
    if (stage !== 0) {
      setViewing(null);
    }
  }, [stage]);
  /** Back to the steps; focus returns to the item that opened the view. */
  const closeResult = () => {
    const id = viewing;
    setViewing(null);
    requestAnimationFrame(() => {
      document
        .querySelector<HTMLElement>(
          `[data-result-id="${id}"] .list-item__label`
        )
        ?.focus();
    });
  };
  const viewResult = (id: string) => {
    setViewing(id);
    window.scrollTo({ top: 0 });
  };
  const selectFinding = (id: string) => {
    setSelectedFinding(id);
    window.scrollTo({ top: 0 });
    if (isNarrow()) {
      setLeftOpen(false);
      main.current?.focus();
    }
  };

  // The stage's own page; Project setup swaps it for an opened table.
  const stageBody =
    stage === 2 ? (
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
        draftView={draftView}
        onDraftView={showDraftView}
        onReviewItem={setReviewItem}
        project={project}
        reviewItem={reviewItem}
        stage={stage}
        state={state}
        update={update}
      />
    );
  return (
    <div className="study" data-contracted={contracted || undefined} ref={root}>
      <div className="study__top">
        <StageStepper
          contracted={contracted}
          onToggle={toggle}
          project={project}
          stage={stage}
          state={state}
        />
      </div>
      <StageInstructions key={stage} stage={stage} />
      {stage === 2 && groups.length > 1 ? (
        <div className="study__categories">
          <Text className="study__categories-label" variant="label">
            Categories
          </Text>
          <Tabs
            aria-label="Result categories"
            className="study__groups"
            onValueChange={(value) => {
              setGroup(value);
              setSelectedFinding("");
            }}
            tabs={[
              { label: "All", value: "all" },
              ...groups.map((name) => ({ label: name, value: name })),
            ]}
            value={group}
          />
        </div>
      ) : null}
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
            <StudySideLeft
              draftView={draftView}
              finding={finding}
              findings={findings}
              onDraftView={showDraftView}
              onOpenChange={setLeftOpen}
              onReviewItem={setReviewItem}
              onSelectFinding={selectFinding}
              onView={viewResult}
              open={leftOpen}
              project={project}
              reviewItem={reviewItem}
              screening={{
                background,
                onBackground: setBackground,
                onTopic: setTopicId,
                state,
                topicId: topic?.id,
                update,
              }}
              stage={stage}
              state={state}
              update={update}
              viewing={viewing}
            />
          </div>
          <main className="study__main" ref={main} tabIndex={-1}>
            {viewing ? (
              <IngestionResultView
                id={viewing}
                onBack={closeResult}
                project={project}
                state={state}
              />
            ) : (
              stageBody
            )}
          </main>
          <div className="study__side study__side--right" data-open={rightOpen}>
            <StudySideRight
              onOpenChange={setRightOpen}
              open={rightOpen}
              project={project}
              scope={scope}
              scopeName={scopeName}
              stage={stage}
              state={state}
              update={update}
            />
          </div>
        </div>
      )}
    </div>
  );
}
