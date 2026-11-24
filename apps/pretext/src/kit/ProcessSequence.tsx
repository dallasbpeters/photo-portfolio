import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { ProcessSheet } from "./ProcessSheet";
import "./ProcessSequence.css";

/**
 * What Pretext does, as one loop, told with the same small blocks
 * throughout: scattered blocks are collected into a stack, fly out of it
 * to assemble lines (each checked), the lines are screened (some kept, some
 * set aside), and the kept lines land on a printed page and become text.
 * For the sign-in screen. With reduced motion it holds on the printed page.
 */

export const PROCESS_STEPS = [
  { detail: "Results, protocol and papers", label: "Collect the pieces" },
  { detail: "Findings drafted and checked", label: "Assemble and check" },
  { detail: "Evidence screened and filtered", label: "Screen the evidence" },
  { detail: "One traceable manuscript", label: "Export the document" },
] as const;

/** How long each step holds; the page holds longest, to be read. */
const STEP_MS = [3000, 3800, 3200, 6400] as const;
const LAST_STEP = PROCESS_STEPS.length - 1;
const EASE = [0.22, 1, 0.36, 1] as const;

/* ---------------------------------------------------------------- layout */

/** The rows the blocks assemble into; `keep` is what screening keeps. */
const ROWS = [
  { accent: false, blocks: 17, id: "r1", keep: true },
  { accent: false, blocks: 12, id: "r2", keep: false },
  { accent: true, blocks: 15, id: "r3", keep: true },
  { accent: false, blocks: 18, id: "r4", keep: true },
  { accent: false, blocks: 10, id: "r5", keep: false },
  { accent: false, blocks: 16, id: "r6", keep: true },
  { accent: true, blocks: 14, id: "r7", keep: true },
  { accent: false, blocks: 11, id: "r8", keep: false },
] as const;

type Row = (typeof ROWS)[number];

const BLOCKS = ROWS.flatMap((row, r) =>
  Array.from({ length: row.blocks }, (_, c) => ({
    c,
    id: `${row.id}-${c}`,
    r,
    row,
  }))
);

/** Collected: one tidy stack, in the middle. */
const VIEW = { height: 640, width: 800 };
const STACK_COLUMNS = 15;
const STACK_GAP = 2;
const STACK_SIZE = 18;
const STACK_ROWS = Math.ceil(BLOCKS.length / STACK_COLUMNS);
const STACK = {
  columns: STACK_COLUMNS,
  gap: STACK_GAP,
  size: STACK_SIZE,
  x: (VIEW.width - (STACK_COLUMNS * (STACK_SIZE + STACK_GAP) - STACK_GAP)) / 2,
  y: (VIEW.height - (STACK_ROWS * (STACK_SIZE + STACK_GAP) - STACK_GAP)) / 2,
};
/** Assembled: rows across the middle. */
const ROW_BLOCK = { gap: 2, height: 12, width: 22 };
const LONGEST_ROW = Math.max(...ROWS.map((row) => row.blocks));
const ROWS_WIDTH =
  LONGEST_ROW * (ROW_BLOCK.width + ROW_BLOCK.gap) - ROW_BLOCK.gap;
/** The rows, as a group, sit in the middle of the scene. */
const ROW_X = (VIEW.width - ROWS_WIDTH) / 2;
const ROW_GAP = 30;
const ROW_Y =
  (VIEW.height - ((ROWS.length - 1) * ROW_GAP + ROW_BLOCK.height)) / 2;
const rowY = (r: number) => ROW_Y + r * ROW_GAP;
const rowEnd = (row: Row) =>
  ROW_X + row.blocks * (ROW_BLOCK.width + ROW_BLOCK.gap) - ROW_BLOCK.gap;

/** The printed sheet: A4, 1 : √2. */
const SHEET = { height: 610, width: 431, x: 185, y: 15 };
/** Where the kept rows land on the sheet, as lines of text. */
const SHEET_TEXT = { gap: 17, top: 196, width: 335, x: 48 };
const keptBefore = (r: number) =>
  ROWS.slice(0, r).filter((row) => row.keep).length;

/** A scattered starting place for block `i`: spread, tilted, repeatable. */
const noise = (n: number) => {
  const x = Math.sin(n * 12.9898) * 43_758.5453;
  return x - Math.floor(x);
};
const scatter = (i: number) => ({
  rotate: Math.round(noise(i + 0.5) * 90 - 45),
  x: Math.round(noise(i + 0.1) * 760 + 10),
  y: Math.round(noise(i + 0.3) * 600 + 10),
});

type Block = (typeof BLOCKS)[number];

/** Where a block is, how big, and how visible, at a step. */
const blockAt = (block: Block, i: number, step: number) => {
  const { c, r, row } = block;
  if (step === 0) {
    return {
      height: STACK.size,
      opacity: 1,
      rotate: 0,
      width: STACK.size,
      x: STACK.x + (i % STACK.columns) * (STACK.size + STACK.gap),
      y: STACK.y + Math.floor(i / STACK.columns) * (STACK.size + STACK.gap),
    };
  }
  if (step === 3) {
    // Kept rows land on the sheet as a line of words, then dissolve into it.
    const line = keptBefore(r);
    const width = (SHEET_TEXT.width - (row.blocks - 1) * 3) / row.blocks;
    return {
      height: 5,
      opacity: 0,
      rotate: 0,
      width,
      x: SHEET.x + SHEET_TEXT.x + c * (width + 3),
      y: SHEET.y + SHEET_TEXT.top + line * SHEET_TEXT.gap,
    };
  }
  const dropped = step === 2 && !row.keep;
  return {
    height: ROW_BLOCK.height,
    opacity: dropped ? 0.22 : 1,
    rotate: 0,
    width: ROW_BLOCK.width,
    x: ROW_X + c * (ROW_BLOCK.width + ROW_BLOCK.gap) - (dropped ? 14 : 0),
    y: rowY(r),
  };
};

const blockTone = (block: Block, step: number) => {
  if (step === 0) {
    return "process-sequence__block";
  }
  if (step === 2 && !block.row.keep) {
    return "process-sequence__block process-sequence__block--dropped";
  }
  return block.row.accent
    ? "process-sequence__block process-sequence__block--accent"
    : "process-sequence__block process-sequence__block--set";
};

/** When a block moves at a step: one after another, in reading order. */
const blockDelay = (block: Block, i: number, step: number) => {
  if (step === 0) {
    return (i % 23) * 0.025;
  }
  if (step === 1) {
    return block.r * 0.12 + block.c * 0.035;
  }
  if (step === 3) {
    return block.row.keep ? keptBefore(block.r) * 0.08 + block.c * 0.012 : 0;
  }
  return 0;
};

interface PartProps {
  /** Counts loops, so the blocks fly in afresh each time round. */
  cycle: number;
  duration: number;
  reduced: boolean;
  step: number;
}

/* ----------------------------------------------------------------- parts */

function Blocks({ cycle, duration, step }: PartProps) {
  return BLOCKS.map((block, i) => {
    const start = scatter(i);
    const target = blockAt(block, i, step);
    // On the sheet a block shows for a moment, then the text takes its place.
    const animate =
      step === 3 && block.row.keep ? { ...target, opacity: [1, 1, 0] } : target;
    return (
      <motion.rect
        animate={animate}
        className={blockTone(block, step)}
        initial={{
          height: STACK.size,
          opacity: 0,
          rotate: start.rotate,
          width: STACK.size,
          x: start.x,
          y: start.y,
        }}
        // Remounted each loop, so the blocks fly in from scattered again.
        key={`${block.id}-${cycle}`}
        rx={0}
        style={{ transformBox: "fill-box", transformOrigin: "center" }}
        transition={{
          delay: blockDelay(block, i, step),
          duration,
          ease: EASE,
          opacity:
            step === 3 && block.row.keep
              ? { delay: 0.4 + keptBefore(block.r) * 0.08, duration: 1.2 }
              : { duration: duration / 2 },
        }}
      />
    );
  });
}

/** Step 2: a check at the end of each row once it is built. */
function Checks({ duration, step }: PartProps) {
  return ROWS.map((row, r) => {
    const shown = (step === 1 || step === 2) && !(step === 2 && !row.keep);
    const x = rowEnd(row) + 14;
    const y = rowY(r) + 4;
    return (
      <motion.path
        animate={{ opacity: shown ? 1 : 0, pathLength: shown ? 1 : 0 }}
        className="process-sequence__check"
        d={`M ${x} ${y} l 4 4 l 9 -10`}
        initial={false}
        key={row.id}
        transition={{
          delay: shown && step === 1 ? 0.7 + r * 0.12 : 0,
          duration: duration / 2,
        }}
      />
    );
  });
}

/** Step 3: the screen passing down the rows. */
function Screen({ reduced, step }: PartProps) {
  const sweeping = step === 2 && !reduced;
  return (
    <motion.rect
      animate={
        sweeping
          ? {
              opacity: [0, 1, 1, 0],
              y: [ROW_Y - 20, rowY(ROWS.length - 1) + 26],
            }
          : { opacity: 0, y: ROW_Y - 20 }
      }
      className="process-sequence__screen"
      height={3}
      initial={false}
      rx={1.5}
      transition={{ duration: sweeping ? 1.8 : 0, ease: "easeInOut" }}
      width={ROWS_WIDTH + 48}
      x={ROW_X - 24}
    />
  );
}

/** Step 4: the printed sheet. Its text is revealed top to bottom. */
function Sheet({ duration, reduced, step }: PartProps) {
  const shown = step === 3;
  return (
    <motion.g
      animate={{ opacity: shown ? 1 : 0, y: shown ? 0 : 24 }}
      initial={false}
      transition={{ duration, ease: EASE }}
    >
      <rect
        className="process-sequence__paper"
        filter="url(#process-sequence-shadow)"
        height={SHEET.height}
        width={SHEET.width}
        x={SHEET.x}
        y={SHEET.y}
      />
      <foreignObject
        height={SHEET.height}
        width={SHEET.width}
        x={SHEET.x}
        y={SHEET.y}
      >
        <motion.div
          animate={{
            clipPath: shown ? "inset(0% 0% 0% 0%)" : "inset(0% 0% 100% 0%)",
          }}
          className="process-sequence__print"
          initial={false}
          transition={{
            delay: shown && !reduced ? 0.6 : 0,
            duration: shown && !reduced ? 1.8 : 0,
            ease: "easeInOut",
          }}
        >
          <ProcessSheet />
        </motion.div>
      </foreignObject>
    </motion.g>
  );
}

/* ------------------------------------------------------------- component */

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
  const [playing, setPlaying] = useState(0);
  const [cycle, setCycle] = useState(0);
  const held = heldStep ?? (reduced ? LAST_STEP : null);
  const step = held ?? playing;

  useEffect(() => {
    if (held !== null) {
      return;
    }
    const timer = window.setTimeout(() => {
      if (playing === LAST_STEP) {
        setCycle((n) => n + 1);
      }
      setPlaying((s) => (s + 1) % PROCESS_STEPS.length);
    }, STEP_MS[playing] ?? STEP_MS[0]);
    return () => window.clearTimeout(timer);
  }, [held, playing]);

  const current = PROCESS_STEPS[step] ?? PROCESS_STEPS[0];
  const parts = { cycle, duration: reduced ? 0 : 0.9, reduced, step };

  return (
    <figure
      className={
        className ? `process-sequence ${className}` : "process-sequence"
      }
    >
      <svg
        aria-label={`How Pretext works: ${PROCESS_STEPS.map((s) => s.label.toLowerCase()).join(", ")}.`}
        className="process-sequence__art"
        preserveAspectRatio="xMidYMid meet"
        role="img"
        viewBox={`0 0 ${VIEW.width} ${VIEW.height}`}
      >
        <defs>
          <filter
            height="130%"
            id="process-sequence-shadow"
            width="130%"
            x="-15%"
            y="-10%"
          >
            <feDropShadow
              dx="0"
              dy="1"
              floodColor="#000"
              floodOpacity="0.12"
              stdDeviation="1"
            />
            <feDropShadow
              dx="0"
              dy="14"
              floodColor="#000"
              floodOpacity="0.18"
              stdDeviation="16"
            />
          </filter>
        </defs>
        <Sheet {...parts} />
        <Blocks {...parts} />
        <Checks {...parts} />
        <Screen {...parts} />
      </svg>
      <figcaption className="process-sequence__caption">
        <ol className="process-sequence__steps">
          {PROCESS_STEPS.map((s, i) => (
            <li
              aria-current={i === step ? "step" : undefined}
              className="process-sequence__step"
              key={s.label}
            >
              <span className="process-sequence__number">{i + 1}</span>
              <span>{s.label}</span>
            </li>
          ))}
        </ol>
        <motion.p
          animate={{ opacity: 1, y: 0 }}
          className="process-sequence__detail"
          initial={{ opacity: 0, y: 4 }}
          key={current.label}
          transition={{ duration: reduced ? 0 : 0.4 }}
        >
          {current.detail}
        </motion.p>
      </figcaption>
    </figure>
  );
}
