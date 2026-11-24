import { motion, useReducedMotion } from "motion/react";
import {
  type RefObject,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  BOX,
  type PiecePlan,
  planPieces,
  SHEET,
  SHEET_MIDDLE,
  STEP,
  startOf,
  stretchedAt,
  targetAt,
  VIEW,
  writtenAt,
} from "./documentIntroPlan";
import { ProcessSheet } from "./ProcessSheet";
import { measurePageLines, type PageLine } from "./processLines";
import "./DocumentIntro.css";

/**
 * The long version, kept for a marketing page intro: the sign-in screen
 * uses the shorter ProcessSequence, which stops before the text.
 *
 * What Pretext does, as one loop. Boxes drop into a stack; they fly out and
 * stretch into bars lying over the real words of a page that isn't there
 * yet; a screen passes and drops the pieces that don't belong; then the
 * paper arrives under the bars and each bar becomes its words: it grows to
 * the height of the type and clears, and the words show through exactly
 * where it lay.
 *
 * About seventy pieces, each moved only by transform and opacity. The text
 * shows through windows the size of the bars (a clip), so there is one
 * shape per word group from box to type. The loop pauses while the tab is
 * hidden. With reduced motion it shows the printed page, still.
 */

export const INTRO_STEPS = [
  "Collect the pieces",
  "Assemble and check",
  "Screen the evidence",
  "Export the document",
] as const;

/** How long each step holds; the page holds longest, to be read. */
const STEP_MS = [3000, 2200, 2200, 6800] as const;
/** One easing for everything that settles: fast, then slowing into place. */
const SETTLE = [0.22, 1, 0.36, 1] as const;
/** Three speeds, no more. */
const QUICK = 0.35;
const BASE = 0.6;
const SLOW = 0.9;
/**
 * With a bleed, the drawing is cropped close round the page, top to just
 * short of its foot, so the page is larger and runs off the bottom.
 */
const ZOOMED_HEIGHT = 590;
/** How far the whole scene is turned: a printout lying on a desk. */
const TILT = -1.6;
/** How long writing the page out takes, square after square. */
const BUILD = 2.2;
/** How long the squares take, together, to stretch into their bars. */
const STRETCH = 0.9;
/** How long the screen takes to pass down the page. */
const SWEEP = 1.4;
/** How far the margin round the sheet reaches: room for its shadow. */
const DESK = 40;
/** More room below and right, where the light throws the shadow. */
const DESK_FAR = 80;

/**
 * Sheets under the page, bottom first: each turned and nudged a little
 * differently, as a stack of printouts lies. Dealt in before the page.
 */
const UNDER = [
  { rotate: 4.5, x: 10, y: 8 },
  { rotate: -3.5, x: -9, y: 12 },
  { rotate: 1.8, x: 5, y: 4 },
] as const;
const DEAL_GAP = 0.08;
const DEAL_DROP = 14;
/** The page settles, then its lines start turning into text. */
const PAPER_AT = 0.15;
const lineAt = (k: number) => 0.75 + k * 0.08;

interface Scene {
  firstY: number;
  lastY: number;
  lines: PageLine[];
  pieces: PiecePlan[];
}

interface PartProps {
  cycle: number;
  scene: Scene;
  step: number;
}

const toneOf = (piece: PiecePlan, step: number) => {
  if (step === STEP.collect) {
    return "document-intro__piece";
  }
  if (piece.extra && step >= STEP.screen) {
    return "document-intro__piece document-intro__piece--dropped";
  }
  return piece.line.accent
    ? "document-intro__piece document-intro__piece--accent"
    : "document-intro__piece document-intro__piece--set";
};

/** When a piece moves at a step. */
const delayOf = (piece: PiecePlan, scene: Scene, step: number) => {
  if (step === STEP.collect) {
    // Written as a page is: in uneven bursts, roughly downwards.
    return writtenAt(piece, scene.lines.length, BUILD);
  }
  if (step === STEP.assemble) {
    return stretchedAt(piece, STRETCH);
  }
  if (step === STEP.screen && piece.extra) {
    // As the screen passes its line.
    const span = scene.lastY - scene.firstY || 1;
    return ((piece.line.y - scene.firstY) / span) * SWEEP;
  }
  return 0;
};

function Pieces({ cycle, scene, step }: PartProps) {
  return scene.pieces.map((piece) => {
    const target = targetAt(piece, step);
    const becoming = step === STEP.export && !piece.extra;
    const delay = delayOf(piece, scene, step);
    const typeHeight = piece.line.height;
    return (
      <motion.rect
        animate={
          becoming
            ? {
                ...target,
                // It grows to the height of its words and clears.
                opacity: [1, 1, 0],
                scaleY: [target.scaleY, typeHeight / BOX, typeHeight / BOX],
              }
            : { ...target }
        }
        className={toneOf(piece, step)}
        height={BOX}
        initial={{ ...startOf(piece) }}
        // Remounted each loop, so the page is written out again.
        key={`${piece.id}-${cycle}`}
        // Motion sets the origin itself on SVG (a CSS transform-origin is
        // overwritten). From the left middle, a bar's left edge and middle
        // stay where the plan puts them as it stretches.
        style={{ originX: 0, originY: 0.5, transformBox: "fill-box" }}
        transition={
          becoming
            ? {
                delay: lineAt(piece.lineIndex),
                duration: BASE,
                ease: SETTLE,
                times: [0, 0.45, 1],
              }
            : {
                delay,
                duration: step === STEP.collect ? QUICK : BASE,
                ease: SETTLE,
                // Written, a mark simply appears.
                opacity: {
                  delay,
                  duration: step === STEP.collect ? 0.08 : QUICK,
                },
              }
        }
        width={BOX}
      />
    );
  });
}

/** The screen passing down the page. */
function Screen({ scene, step }: PartProps) {
  const sweeping = step === STEP.screen;
  const top = scene.firstY - 10;
  const bottom = scene.lastY + 18;
  return (
    <motion.rect
      animate={
        sweeping
          ? { opacity: [0, 1, 1, 0], y: [top, bottom] }
          : { opacity: 0, y: top }
      }
      className="document-intro__screen"
      height={2}
      initial={false}
      transition={{ duration: sweeping ? SWEEP : 0, ease: "easeInOut" }}
      width={SHEET.width - 40}
      x={SHEET.x + 20}
    />
  );
}

/**
 * The windows the text shows through: one per word group, each opening
 * from its bar's middle to the full height of its words as the bar clears.
 */
function Windows({
  clipId,
  reduced,
  scene,
  step,
}: PartProps & { clipId: string; reduced: boolean }) {
  const open = step === STEP.export;
  return (
    <clipPath id={clipId}>
      {scene.pieces
        .filter((piece) => !piece.extra)
        .map((piece) => {
          const { line } = piece;
          const middle = line.y + line.height / 2;
          return (
            <motion.rect
              animate={
                open
                  ? { attrY: line.y - 2, height: line.height + 4 }
                  : { attrY: middle, height: 0 }
              }
              initial={false}
              key={piece.id}
              transition={
                open && !reduced
                  ? {
                      delay: lineAt(piece.lineIndex) + 0.08,
                      duration: BASE,
                      ease: SETTLE,
                    }
                  : // Closed again only once the page has faded out.
                    { delay: open ? 0 : SLOW, duration: 0 }
              }
              width={piece.width + 2}
              x={line.x + piece.x - 1}
            />
          );
        })}
    </clipPath>
  );
}

/** The paper, its stack, and (through the windows) its words. */
function Sheet({
  clipId,
  reduced,
  step,
}: Pick<PartProps, "step"> & { clipId: string; reduced: boolean }) {
  const shown = step === STEP.export;
  const timed = (delay: number, duration: number) => ({
    delay: shown && !reduced ? delay : 0,
    duration: shown && !reduced ? duration : 0,
    ease: SETTLE,
  });
  const box = {
    height: SHEET.height + DESK + DESK_FAR,
    width: SHEET.width + DESK + DESK_FAR,
    x: SHEET.x - DESK,
    y: SHEET.y - DESK,
  };
  return (
    <motion.g
      animate={{ opacity: shown ? 1 : 0 }}
      initial={false}
      transition={{ duration: shown || reduced ? 0 : BASE }}
    >
      <foreignObject {...box}>
        <div className="document-intro__desk">
          {UNDER.map((sheet, i) => (
            <motion.div
              animate={
                shown
                  ? { opacity: 1, rotate: sheet.rotate, x: sheet.x, y: sheet.y }
                  : { opacity: 0, rotate: 0, x: 0, y: DEAL_DROP }
              }
              aria-hidden="true"
              className="document-intro__under"
              initial={false}
              key={sheet.rotate}
              transition={timed(i * DEAL_GAP, BASE)}
            />
          ))}
          {/* The page itself: paper and rules, its type held back. */}
          <motion.div
            animate={{ opacity: shown ? 1 : 0 }}
            className="document-intro__paper-sheet"
            initial={false}
            transition={timed(PAPER_AT, QUICK)}
          >
            <ProcessSheet variant="rules" />
          </motion.div>
        </div>
      </foreignObject>
      {/* The type, only where a window is open. */}
      <foreignObject {...box} clipPath={`url(#${clipId})`}>
        <div className="document-intro__desk">
          <div className="document-intro__type">
            <ProcessSheet variant="type" />
          </div>
        </div>
      </foreignObject>
    </motion.g>
  );
}

/** Steps on, one at a time, but not while the tab is hidden. */
const useLoop = (held: number | null, ready: boolean) => {
  const [playing, setPlaying] = useState(0);
  const [cycle, setCycle] = useState(0);
  const [visible, setVisible] = useState(
    () => typeof document === "undefined" || !document.hidden
  );
  useEffect(() => {
    const onChange = () => setVisible(!document.hidden);
    document.addEventListener("visibilitychange", onChange);
    return () => document.removeEventListener("visibilitychange", onChange);
  }, []);
  useEffect(() => {
    if (held !== null || !ready || !visible) {
      return;
    }
    const timer = window.setTimeout(() => {
      if (playing === STEP.export) {
        setCycle((n) => n + 1);
      }
      setPlaying((s) => (s + 1) % INTRO_STEPS.length);
    }, STEP_MS[playing] ?? STEP_MS[0]);
    return () => window.clearTimeout(timer);
  }, [held, playing, ready, visible]);
  return { cycle, step: held ?? playing };
};

/** The page's lines and words, measured on a level, hidden copy. */
const useMeasuredLines = (pageRef: RefObject<HTMLDivElement | null>) => {
  const [lines, setLines] = useState<PageLine[] | null>(null);
  useEffect(() => {
    let alive = true;
    const measure = () => {
      const page = pageRef.current;
      if (alive && page) {
        setLines(measurePageLines(page, SHEET));
      }
    };
    measure();
    document.fonts?.ready.then(measure).catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [pageRef]);
  return lines;
};

export interface DocumentIntroProps {
  /**
   * How much of the page's left edge runs out of the drawing, in drawing
   * units (the page is 431 wide). The drawing then sits against its left
   * edge, so a container that clips there crops the stack by this much.
   */
  bleed?: number;
  className?: string;
  /** Hold on one step (0–3) instead of playing the loop. */
  step?: number;
}

export function DocumentIntro({
  bleed = 0,
  className,
  step: heldStep,
}: DocumentIntroProps) {
  const reduced = useReducedMotion() ?? false;
  const pageRef = useRef<HTMLDivElement>(null);
  const lines = useMeasuredLines(pageRef);
  const held = heldStep ?? (reduced ? STEP.export : null);
  const { cycle, step } = useLoop(held, Boolean(lines));
  const clipId = `process-type-${useId().replace(/:/g, "")}`;

  const scene = useMemo<Scene>(() => {
    const measured = lines ?? [];
    return {
      firstY: measured[0]?.y ?? SHEET.y,
      lastY: measured.at(-1)?.y ?? SHEET.y + SHEET.height,
      lines: measured,
      pieces: planPieces(measured),
    };
  }, [lines]);
  const parts = { cycle, scene, step };

  return (
    <figure
      className={className ? `document-intro ${className}` : "document-intro"}
    >
      <svg
        aria-label={`How Pretext works: ${INTRO_STEPS.join(", ").toLowerCase()}.`}
        className="document-intro__art"
        preserveAspectRatio={bleed ? "xMinYMid meet" : "xMidYMid meet"}
        role="img"
        viewBox={
          bleed
            ? `${SHEET.x + bleed} ${SHEET.y - 6} ${VIEW.width - SHEET.x - bleed} ${ZOOMED_HEIGHT}`
            : `0 0 ${VIEW.width} ${VIEW.height}`
        }
      >
        {/* A level, hidden copy of the page, measured for its lines. */}
        <foreignObject
          className="document-intro__measure"
          height={SHEET.height}
          width={SHEET.width}
          x={SHEET.x}
          y={SHEET.y}
        >
          <div className="document-intro__type" ref={pageRef}>
            <ProcessSheet variant="type" />
          </div>
        </foreignObject>
        <defs>
          <Windows {...parts} clipId={clipId} reduced={reduced} />
        </defs>
        {/* The whole scene lies at one slight angle, from the start: the
            page, its type and its pieces turn together. */}
        <g transform={`rotate(${TILT} ${SHEET_MIDDLE.x} ${SHEET_MIDDLE.y})`}>
          <Sheet clipId={clipId} reduced={reduced} step={step} />
          {/* With reduced motion the page simply shows: nothing moves. */}
          {reduced ? null : (
            <>
              <Pieces {...parts} />
              <Screen {...parts} />
            </>
          )}
        </g>
      </svg>
    </figure>
  );
}
