import InfoIcon from "@hugeicons-pro/core-stroke-sharp/InfoIcon";
import { useEffect, useRef, useState } from "react";
import { Accordion } from "./kit/Accordion";
import { stages } from "./navigation";
import { ResearchStage } from "./ResearchStage";
import { Glyph } from "./stages/Glyph";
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
function useScrolledPast(ref: React.RefObject<HTMLElement | null>) {
  const [past, setPast] = useState(false);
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
  }, [ref]);
  return past;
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
  const main = useRef<HTMLElement>(null);
  const scrolled = useScrolledPast(main);
  const [folded, setFolded] = useFoldedStages();
  const contracted = folded || scrolled;
  const tips = STAGE_TIPS[stage];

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
        <Accordion
          className="study__instructions"
          defaultValue={tips ? [] : ["instructions"]}
          items={[
            {
              details: tips ? <StudyTips tips={tips} /> : INSTRUCTIONS[stage],
              leadingIcon: <Glyph icon={InfoIcon} />,
              summary: tips ? undefined : "Instructions coming soon.",
              title: tips
                ? `Instructions - Tips for ${stages[stage][0]}`
                : "Instructions",
              value: "instructions",
            },
          ]}
        />
      </div>
      <div className="study__body">
        <div className="study__side study__side--left" data-open={leftOpen}>
          <StudyLeftPanel
            onOpenChange={setLeftOpen}
            open={leftOpen}
            project={project}
            stage={stage}
            state={state}
          />
        </div>
        <main className="study__main" ref={main}>
          <ResearchStage
            project={project}
            stage={stage}
            state={state}
            update={update}
          />
        </main>
        <div className="study__side study__side--right" data-open={rightOpen}>
          <StudyRightPanel
            onOpenChange={setRightOpen}
            open={rightOpen}
            project={project}
            stage={stage}
            state={state}
            update={update}
          />
        </div>
      </div>
    </div>
  );
}
