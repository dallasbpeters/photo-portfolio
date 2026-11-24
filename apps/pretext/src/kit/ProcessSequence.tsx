import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import "./ProcessSequence.css";

/**
 * What Pretext does, as one loop: scattered pieces (boxes: results, papers,
 * protocol) are collected into a stack, assembled into lines of text that
 * write themselves in and are checked, screened (some kept, some set aside),
 * and the kept lines set onto one exported page. For the sign-in screen.
 * With reduced motion it holds on the finished page.
 */

export const PROCESS_STEPS = [
  { detail: "Results, protocol and papers", label: "Collect the pieces" },
  { detail: "Findings drafted and checked", label: "Assemble and check" },
  { detail: "Evidence screened and filtered", label: "Screen the evidence" },
  { detail: "One traceable manuscript", label: "Export the document" },
] as const;

const LAST_STEP = PROCESS_STEPS.length - 1;
const EASE = [0.22, 1, 0.36, 1] as const;

/* ---------------------------------------------------------------- pieces */

const BOX = { gap: 8, height: 20, width: 30 };
const STACK = { columns: 3, x: 40, y: 118 };

/** Where each box starts, scattered and tilted, before it is collected. */
const PIECES = [
  { from: [-40, 10, -18], id: "b1" },
  { from: [150, -20, 12], id: "b2" },
  { from: [230, 60, -8], id: "b3" },
  { from: [-30, 150, 20], id: "b4" },
  { from: [210, 190, -14], id: "b5" },
  { from: [120, 340, 9], id: "b6" },
  { from: [-50, 280, -22], id: "b7" },
  { from: [250, 300, 16], id: "b8" },
  { from: [60, -40, -6], id: "b9" },
  { from: [180, 380, -12], id: "b10" },
  { from: [10, 380, 14], id: "b11" },
  { from: [260, 120, -16], id: "b12" },
] as const;

/** Its place in the stack: three across, four down. */
const stackSpot = (i: number) => ({
  x: STACK.x + (i % STACK.columns) * (BOX.width + BOX.gap),
  y: STACK.y + Math.floor(i / STACK.columns) * (BOX.height + BOX.gap),
});
const STACK_RIGHT = STACK.x + STACK.columns * (BOX.width + BOX.gap);

/* ----------------------------------------------------------------- lines */

/** Each line is a few words; `keep` is what screening keeps. */
const LINES = [
  { accent: false, id: "l1", keep: true, words: [64, 38, 72] },
  { accent: false, id: "l2", keep: false, words: [48, 90] },
  { accent: true, id: "l3", keep: true, words: [80, 30, 60] },
  { accent: false, id: "l4", keep: true, words: [56, 70, 44] },
  { accent: false, id: "l5", keep: false, words: [92, 40] },
  { accent: false, id: "l6", keep: true, words: [40, 62, 58] },
  { accent: true, id: "l7", keep: true, words: [70, 48, 52] },
  { accent: false, id: "l8", keep: false, words: [60, 74] },
] as const;

type Line = (typeof LINES)[number];

const WORD_GAP = 7;
const LINE_X = 330;
const LINE_TOP = 72;
const LINE_GAP = 32;
const lineY = (i: number) => LINE_TOP + i * LINE_GAP;
const lineLength = (line: Line) =>
  line.words.reduce((sum, w) => sum + w + WORD_GAP, -WORD_GAP);

/** Each word's left edge within its line. */
const wordStarts = (line: Line) =>
  line.words.map((_, j) =>
    line.words.slice(0, j).reduce((sum, w) => sum + w + WORD_GAP, 0)
  );

/** The exported page, and where kept lines sit on it. */
const PAGE = { height: 300, width: 260, x: 310, y: 40 };
const keptIndex = (i: number) =>
  LINES.slice(0, i).filter((line) => line.keep).length;

const thread = (i: number) => {
  const fromY = STACK.y + 6 + i * 11;
  const y = lineY(i) + 2;
  return `M ${STACK_RIGHT + 4} ${fromY} C ${STACK_RIGHT + 80} ${fromY}, ${LINE_X - 90} ${y}, ${LINE_X - 10} ${y}`;
};

interface PartProps {
  duration: number;
  reduced: boolean;
  step: number;
}

/* ----------------------------------------------------------------- parts */

/** Step 1: boxes fly in, straighten, and stack up. */
function Pieces({ duration, step }: PartProps) {
  return PIECES.map((piece, i) => {
    const spot = stackSpot(i);
    return (
      <motion.g
        animate={{
          opacity: step >= 3 ? 0 : 1,
          rotate: 0,
          scale: step >= 3 ? 0.8 : 1,
          x: spot.x,
          y: spot.y,
        }}
        initial={{
          opacity: 0,
          rotate: piece.from[2],
          scale: 1,
          x: piece.from[0],
          y: piece.from[1],
        }}
        // Remounted each time the loop comes back to step 1, so they fly in again.
        key={`${piece.id}-${step === 0 ? "in" : "held"}`}
        style={{ transformBox: "fill-box", transformOrigin: "center" }}
        transition={{ delay: step === 0 ? i * 0.07 : 0, duration, ease: EASE }}
      >
        <rect
          className="process-sequence__box"
          height={BOX.height}
          rx={3}
          width={BOX.width}
        />
        <rect
          className="process-sequence__box-mark"
          height={3}
          rx={1.5}
          width={BOX.width - 12 - (i % 3) * 4}
          x={6}
          y={6}
        />
        <rect
          className="process-sequence__box-mark"
          height={3}
          rx={1.5}
          width={BOX.width - 16}
          x={6}
          y={12}
        />
      </motion.g>
    );
  });
}

/** Step 2: a thread from the stack to each line, with text flowing along it. */
function Threads({ duration, reduced, step }: PartProps) {
  const shown = step >= 1 && step < 3;
  return LINES.map((line, i) => {
    const d = thread(i);
    const tone = line.accent ? " process-sequence__thread--accent" : "";
    return (
      <g key={line.id}>
        <motion.path
          animate={{ opacity: shown ? 1 : 0, pathLength: shown ? 1 : 0 }}
          className={`process-sequence__thread${tone}`}
          d={d}
          initial={false}
          transition={{ delay: shown ? i * 0.05 : 0, duration, ease: EASE }}
        />
        <motion.path
          animate={
            shown && !reduced
              ? { opacity: 1, strokeDashoffset: [0, -28] }
              : { opacity: 0, strokeDashoffset: 0 }
          }
          className={`process-sequence__flow${tone}`}
          d={d}
          initial={false}
          transition={{
            opacity: { delay: shown ? 0.5 + i * 0.05 : 0, duration: 0.4 },
            strokeDashoffset: {
              duration: 1.1,
              ease: "linear",
              repeat: Number.POSITIVE_INFINITY,
            },
          }}
        />
      </g>
    );
  });
}

/** Where a line is at a step: on its row, set aside by the screen, or on the page. */
const lineAt = (line: Line, i: number, step: number) => {
  const dropped = step >= 2 && !line.keep;
  if (step >= 3 && line.keep) {
    const set = keptIndex(i);
    return { dropped, opacity: 1, x: PAGE.x + 26, y: PAGE.y + 70 + set * 34 };
  }
  let opacity = 0;
  if (step >= 1 && step < 3) {
    opacity = dropped ? 0.25 : 1;
  }
  return { dropped, opacity, x: dropped ? LINE_X - 10 : LINE_X, y: lineY(i) };
};

const wordTone = (line: Line, dropped: boolean) => {
  if (dropped) {
    return " process-sequence__word--dropped";
  }
  return line.accent ? " process-sequence__word--accent" : "";
};

/** Steps 2–4: lines write themselves in word by word, are screened, then set. */
function Lines({ duration, step }: PartProps) {
  const written = step >= 1;
  return LINES.map((line, i) => {
    const { dropped, ...place } = lineAt(line, i, step);
    const starts = wordStarts(line);
    return (
      <motion.g
        animate={place}
        initial={false}
        key={line.id}
        transition={{ delay: step === 3 ? i * 0.05 : 0, duration, ease: EASE }}
      >
        {line.words.map((width, j) => (
          <motion.rect
            animate={{ width: written ? width : 0 }}
            className={`process-sequence__word${wordTone(line, dropped)}`}
            height={5}
            initial={false}
            key={`${line.id}-${starts[j]}`}
            rx={2.5}
            transition={{
              delay: written && step === 1 ? 0.35 + i * 0.09 + j * 0.14 : 0,
              duration: duration * 0.6,
              ease: "easeOut",
            }}
            x={starts[j]}
            y={0}
          />
        ))}
      </motion.g>
    );
  });
}

/** Step 2: a check beside each line once it is written. */
function Checks({ duration, step }: PartProps) {
  return LINES.map((line, i) => {
    const shown = step >= 1 && step < 3 && !(step >= 2 && !line.keep);
    const x = LINE_X + lineLength(line) + 14;
    const y = lineY(i) + 3;
    return (
      <motion.path
        animate={{ opacity: shown ? 1 : 0, pathLength: shown ? 1 : 0 }}
        className="process-sequence__check"
        d={`M ${x} ${y} l 4 4 l 8 -9`}
        initial={false}
        key={line.id}
        transition={{
          delay: shown && step === 1 ? 1.1 + i * 0.09 : 0,
          duration: duration / 2,
        }}
      />
    );
  });
}

/** Step 3: the screen passing down the lines. */
function Screen({ reduced, step }: PartProps) {
  const sweeping = step === 2 && !reduced;
  return (
    <motion.rect
      animate={
        sweeping
          ? {
              opacity: [0, 1, 1, 0],
              y: [LINE_TOP - 18, lineY(LINES.length - 1) + 18],
            }
          : { opacity: 0, y: LINE_TOP - 18 }
      }
      className="process-sequence__screen"
      height={3}
      initial={false}
      rx={1.5}
      transition={{ duration: sweeping ? 1.8 : 0, ease: "easeInOut" }}
      width={300}
      x={LINE_X - 20}
    />
  );
}

/** Step 4: the page the kept lines are set on. */
function Page({ duration, step }: PartProps) {
  const shown = step >= 3;
  return (
    <motion.g
      animate={{ opacity: shown ? 1 : 0, y: shown ? 0 : 18 }}
      initial={false}
      transition={{ duration, ease: EASE }}
    >
      <rect
        className="process-sequence__page"
        height={PAGE.height}
        rx={8}
        width={PAGE.width}
        x={PAGE.x}
        y={PAGE.y}
      />
      <rect
        className="process-sequence__heading"
        height={9}
        rx={2}
        width={120}
        x={PAGE.x + 26}
        y={PAGE.y + 32}
      />
      <rect
        className="process-sequence__tag"
        height={20}
        rx={4}
        width={52}
        x={PAGE.x + PAGE.width - 70}
        y={PAGE.y + PAGE.height - 36}
      />
      <text
        className="process-sequence__tag-text"
        x={PAGE.x + PAGE.width - 44}
        y={PAGE.y + PAGE.height - 22}
      >
        DOCX
      </text>
    </motion.g>
  );
}

/* ------------------------------------------------------------- component */

export interface ProcessSequenceProps {
  className?: string;
  /** Hold on one step (0–3) instead of playing the loop. */
  step?: number;
  /** How long each step holds, in milliseconds. */
  stepMs?: number;
}

export function ProcessSequence({
  className,
  step: heldStep,
  stepMs = 3600,
}: ProcessSequenceProps) {
  const reduced = useReducedMotion() ?? false;
  const [playing, setPlaying] = useState(0);
  const held = heldStep ?? (reduced ? LAST_STEP : null);
  const step = held ?? playing;

  useEffect(() => {
    if (held !== null) {
      return;
    }
    const timer = window.setInterval(
      () => setPlaying((s) => (s + 1) % PROCESS_STEPS.length),
      stepMs
    );
    return () => window.clearInterval(timer);
  }, [held, stepMs]);

  const current = PROCESS_STEPS[step] ?? PROCESS_STEPS[0];
  const parts = { duration: reduced ? 0 : 0.9, reduced, step };

  return (
    <figure
      className={
        className ? `process-sequence ${className}` : "process-sequence"
      }
    >
      <svg
        aria-label={`How Pretext works: ${PROCESS_STEPS.map((s) => s.label.toLowerCase()).join(", ")}.`}
        className="process-sequence__art"
        role="img"
        viewBox="0 0 640 380"
      >
        <Threads {...parts} />
        <Pieces {...parts} />
        <Page {...parts} />
        <Lines {...parts} />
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
