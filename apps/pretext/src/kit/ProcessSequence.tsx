import { motion, useReducedMotion } from "motion/react";
import { type RefObject, useEffect, useMemo, useRef, useState } from "react";
import { ProcessSheet } from "./ProcessSheet";
import { measurePageLines, type PageLine } from "./processLines";
import {
  BOX,
  draftMiddle,
  lastPieceOrder,
  type PiecePlan,
  planPieces,
  planRows,
  type RowPlan,
  SHEET,
  STEP,
  startOf,
  targetAt,
  VIEW,
} from "./processPlan";
import "./ProcessSequence.css";

/**
 * What Pretext does, as one loop, told with pieces that are the page's own
 * words. Boxes are collected into a stack; they fly out and stretch into
 * the rows of a draft, each the length of a line of the page, and each row
 * is checked; the rows are screened (the extra ones dropped); and the kept
 * rows land on their lines of a printed page and turn into the text, line
 * by line. For the sign-in screen, on wide screens only.
 *
 * About seventy pieces, each moved only by transform and opacity, so the
 * browser animates them without laying anything out. The loop pauses while
 * the tab is hidden. With reduced motion it shows the printed page, still.
 */

export const PROCESS_STEPS = [
  "Collect the pieces",
  "Assemble and check",
  "Screen the evidence",
  "Export the document",
] as const;

/** How long each step holds; the page holds longest, to be read. */
const STEP_MS = [3200, 3800, 2400, 7600] as const;
const EASE = [0.22, 1, 0.36, 1] as const;
const DURATION = 0.9;
/** Every piece's move starts within this long of the first. */
const SPREAD = 1.4;
/** Between one row's move and the next, when the rows move together. */
const ROW_STAGGER = 0.03;
/** How far the margin round the sheet reaches: room for its shadow. */
const DESK = 40;
/** More room below and right, where the light throws the shadow. */
const DESK_FAR = 80;

/** When a piece leaves, collecting and assembling: in reading order. */
const arrivalAt = (order: number, count: number) => (order / count) * SPREAD;
/** The sheet's outline draws in, then the paper fills it. */
const OUTLINE = 0.55;
const PAPER_AT = 0.35;
/** When line `k` of the page wipes in, and its pieces fade into it. */
const lineAt = (k: number) => 0.7 + k * 0.1;

interface Scene {
  /** Each row's last piece, so its check follows it. */
  lastOrder: Map<number, number>;
  /** Each kept row's index among the page's lines. */
  lineIndex: Map<string, number>;
  pieces: PiecePlan[];
  rows: RowPlan[];
}

interface PartProps {
  cycle: number;
  scene: Scene;
  step: number;
}

const toneOf = (row: RowPlan, step: number) => {
  const screenedOut = step === STEP.screen && !row.line;
  if (step === STEP.collect || screenedOut) {
    return "process-sequence__piece";
  }
  return row.accent
    ? "process-sequence__piece process-sequence__piece--accent"
    : "process-sequence__piece process-sequence__piece--set";
};

function Pieces({ cycle, scene, step }: PartProps) {
  const count = scene.pieces.length;
  return scene.pieces.map((piece) => {
    const target = targetAt(piece, count, scene.rows.length, step);
    const k = scene.lineIndex.get(piece.row.id);
    const morphing = step === STEP.export && k !== undefined;
    const delay =
      step <= STEP.assemble
        ? arrivalAt(piece.order, count)
        : piece.r * ROW_STAGGER;
    return (
      <motion.rect
        // Spread into plain objects: motion's types take open style objects.
        animate={morphing ? { ...target, opacity: [1, 1, 0] } : { ...target }}
        className={toneOf(piece.row, step)}
        height={BOX}
        initial={{ ...startOf(piece, count) }}
        // Remounted each loop, so the boxes come in from the ring again.
        key={`${piece.id}-${cycle}`}
        // Motion sets the origin itself on SVG; a CSS transform-origin is
        // overwritten. Scaling from the left middle keeps each bar's left
        // edge where the plan puts it.
        style={{ originX: 0, originY: 0.5, transformBox: "fill-box" }}
        transition={{
          delay,
          duration: DURATION,
          ease: EASE,
          opacity: morphing
            ? { delay: lineAt(k), duration: 0.5, times: [0, 0.4, 1] }
            : { delay, duration: DURATION / 2 },
        }}
        width={BOX}
      />
    );
  });
}

/** A check at the end of each row once its last piece lands; faded, not drawn. */
function Checks({ scene, step }: PartProps) {
  const count = scene.pieces.length;
  return scene.rows.map((row, r) => {
    const shown =
      step === STEP.assemble || (step === STEP.screen && row.line !== null);
    const x = row.x + row.width + 10;
    const y = draftMiddle(r, scene.rows.length);
    return (
      <motion.path
        animate={{ opacity: shown ? 1 : 0, scale: shown ? 1 : 0.6 }}
        className="process-sequence__check"
        d={`M ${x} ${y - 1} l 3 3 l 7 -8`}
        initial={false}
        key={row.id}
        style={{ originX: 0.5, originY: 0.5, transformBox: "fill-box" }}
        transition={{
          delay:
            shown && step === STEP.assemble
              ? arrivalAt(scene.lastOrder.get(r) ?? 0, count) + 0.6
              : 0,
          duration: DURATION / 2,
        }}
      />
    );
  });
}

/** The screen passing down the rows. */
function Screen({ scene, step }: PartProps) {
  const sweeping = step === STEP.screen;
  const top = draftMiddle(0, scene.rows.length) - 18;
  const bottom = draftMiddle(scene.rows.length - 1, scene.rows.length) + 14;
  return (
    <motion.rect
      animate={
        sweeping
          ? { opacity: [0, 1, 1, 0], y: [top, bottom] }
          : { opacity: 0, y: top }
      }
      className="process-sequence__screen"
      height={3}
      initial={false}
      transition={{ duration: sweeping ? 1.8 : 0, ease: "easeInOut" }}
      width={SHEET.width - 40}
      x={SHEET.x + 20}
    />
  );
}

/**
 * The printed sheet: HTML, so it takes the kit's elevation shadow. Each
 * line of its text is under a strip of paper that slides away, left to
 * right, as that line's pieces fade into it.
 */
function Sheet({
  pageRef,
  reduced,
  scene,
  step,
}: PartProps & {
  pageRef: RefObject<HTMLDivElement | null>;
  reduced: boolean;
}) {
  const shown = step === STEP.export;
  const lines = scene.rows.flatMap((row) => (row.line ? [row.line] : []));
  const wiped = shown || reduced;
  return (
    <motion.g
      animate={{ opacity: shown ? 1 : 0 }}
      initial={false}
      transition={{ duration: shown || reduced ? 0 : DURATION / 2 }}
    >
      {/* The page is drawn in: its edge first, round the sheet, then the
          paper fills it. */}
      <motion.rect
        animate={{ pathLength: shown ? 1 : 0 }}
        className="process-sequence__outline"
        height={SHEET.height}
        initial={false}
        transition={{
          duration: shown && !reduced ? OUTLINE : 0,
          ease: "easeInOut",
        }}
        width={SHEET.width}
        x={SHEET.x}
        y={SHEET.y}
      />
      <foreignObject
        height={SHEET.height + DESK + DESK_FAR}
        width={SHEET.width + DESK + DESK_FAR}
        x={SHEET.x - DESK}
        y={SHEET.y - DESK}
      >
        <motion.div
          animate={{ opacity: shown ? 1 : 0 }}
          className="process-sequence__desk"
          initial={false}
          transition={{
            delay: shown && !reduced ? PAPER_AT : 0,
            duration: shown && !reduced ? 0.4 : 0,
          }}
        >
          <div className="process-sequence__paper-sheet" ref={pageRef}>
            <ProcessSheet />
          </div>
        </motion.div>
      </foreignObject>
      {/* The strips arrive with the paper, not before it. */}
      <motion.g
        animate={{ opacity: shown ? 1 : 0 }}
        initial={false}
        transition={{
          delay: shown && !reduced ? PAPER_AT : 0,
          duration: shown && !reduced ? 0.4 : 0,
        }}
      >
        {lines.map((line, k) => (
          <motion.rect
            animate={{ scaleX: wiped ? 0 : 1 }}
            className="process-sequence__strip"
            height={line.height + 2}
            initial={false}
            key={line.id}
            style={{ originX: 1, originY: 0.5, transformBox: "fill-box" }}
            transition={{
              // Back in place only once the sheet has faded out, so the text
              // doesn't vanish while the page is still showing.
              delay: shown ? lineAt(k) + 0.15 : DURATION,
              duration: shown ? 0.45 : 0,
              ease: "easeInOut",
            }}
            width={line.width + 4}
            x={line.x - 2}
            y={line.y - 1}
          />
        ))}
      </motion.g>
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
      setPlaying((s) => (s + 1) % PROCESS_STEPS.length);
    }, STEP_MS[playing] ?? STEP_MS[0]);
    return () => window.clearTimeout(timer);
  }, [held, playing, ready, visible]);
  return { cycle, step: held ?? playing };
};

export interface ProcessSequenceProps {
  className?: string;
  /** Hold on one step (0–3) instead of playing the loop. */
  step?: number;
}

export function ProcessSequence({
  className,
  step: heldStep,
}: ProcessSequenceProps) {
  const reduced = useReducedMotion() ?? false;
  const [lines, setLines] = useState<PageLine[] | null>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const held = heldStep ?? (reduced ? STEP.export : null);
  const { cycle, step } = useLoop(held, Boolean(lines));

  // The page's lines and words, measured once its type has loaded.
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
  }, []);

  const scene = useMemo<Scene>(() => {
    const rows = lines?.length ? planRows(lines) : [];
    const pieces = planPieces(rows);
    const lineIndex = new Map(
      rows.filter((row) => row.line).map((row, k) => [row.id, k] as const)
    );
    return { lastOrder: lastPieceOrder(pieces), lineIndex, pieces, rows };
  }, [lines]);
  const parts = { cycle, scene, step };

  return (
    <figure
      className={
        className ? `process-sequence ${className}` : "process-sequence"
      }
    >
      <svg
        aria-label={`How Pretext works: ${PROCESS_STEPS.join(", ").toLowerCase()}.`}
        className="process-sequence__art"
        preserveAspectRatio="xMidYMid meet"
        role="img"
        viewBox={`0 0 ${VIEW.width} ${VIEW.height}`}
      >
        <Sheet {...parts} pageRef={pageRef} reduced={reduced} />
        {/* With reduced motion the page simply shows: nothing moves over it. */}
        {reduced ? null : (
          <>
            <Pieces {...parts} />
            <Checks {...parts} />
            <Screen {...parts} />
          </>
        )}
      </svg>
    </figure>
  );
}
