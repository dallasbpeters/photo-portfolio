import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import "./ProcessSequence.css";

/**
 * What Pretext does, as one loop: scattered pieces are collected, assembled
 * into lines and checked, screened (some kept, some set aside), and the kept
 * lines become one exported document. For the sign-in screen, beside the
 * form. With reduced motion it holds on the finished document.
 */

export const PROCESS_STEPS = [
  { detail: "Results, protocol and papers", label: "Collect the pieces" },
  { detail: "Findings drafted and checked", label: "Assemble and check" },
  { detail: "Evidence screened and filtered", label: "Screen the evidence" },
  { detail: "One traceable manuscript", label: "Export the document" },
] as const;

const LAST_STEP = PROCESS_STEPS.length - 1;

/** Scattered pieces: where each starts, and where step 1 gathers it. */
const PIECES = [
  { from: [-43, 4], id: "p1", to: [86, 114] },
  { from: [150, -9], id: "p2", to: [102, 123] },
  { from: [24, 315], id: "p3", to: [93, 142] },
  { from: [185, 258], id: "p4", to: [114, 137] },
  { from: [-32, 154], id: "p5", to: [82, 158] },
  { from: [220, 108], id: "p6", to: [105, 162] },
  { from: [80, 349], id: "p7", to: [91, 180] },
  { from: [-46, 234], id: "p8", to: [109, 186] },
  { from: [206, 338], id: "p9", to: [96, 201] },
  { from: [122, 73], id: "p10", to: [118, 205] },
  { from: [-4, 73], id: "p11", to: [84, 213] },
  { from: [234, 200], id: "p12", to: [107, 222] },
] as const;

/** The assembled lines: width, amber or not, and whether screening keeps it. */
const LINES = [
  { id: "l1", keep: true, warm: false, width: 112 },
  { id: "l2", keep: false, warm: false, width: 142 },
  { id: "l3", keep: true, warm: true, width: 170 },
  { id: "l4", keep: true, warm: false, width: 200 },
  { id: "l5", keep: false, warm: false, width: 140 },
  { id: "l6", keep: true, warm: false, width: 170 },
  { id: "l7", keep: true, warm: true, width: 198 },
  { id: "l8", keep: false, warm: false, width: 138 },
] as const;

type Line = (typeof LINES)[number];

const LINE_X = 300;
const LINE_TOP = 64;
const LINE_GAP = 28;
const lineY = (i: number) => LINE_TOP + i * LINE_GAP;

/** The exported page, and where kept lines sit on it. */
const PAGE = { height: 210, width: 200, x: 284, y: 60 };
const keptIndex = (i: number) =>
  LINES.slice(0, i).filter((line) => line.keep).length;

const EASE = [0.22, 1, 0.36, 1] as const;

const curve = (i: number) => {
  const from = 150 + i * 8;
  const y = lineY(i);
  return `M 150 ${from} C 210 ${from}, 240 ${y}, ${LINE_X - 4} ${y}`;
};

const lineClass = (line: Line, dropped: boolean) =>
  [
    "process-sequence__line",
    line.warm ? "process-sequence__line--warm" : "",
    dropped ? "process-sequence__line--dropped" : "",
  ]
    .filter(Boolean)
    .join(" ");

interface PartProps {
  duration: number;
  step: number;
}

/** Step 1: the pieces fly in from scattered places and gather. */
function Pieces({ duration, step }: PartProps) {
  return PIECES.map((piece, i) => (
    <motion.circle
      animate={{
        cx: piece.to[0],
        cy: piece.to[1],
        opacity: step >= 3 ? 0 : 1,
        r: step >= 1 ? 2.5 : 3.5,
      }}
      className="process-sequence__piece"
      initial={{ cx: piece.from[0], cy: piece.from[1], opacity: 0, r: 3.5 }}
      // Remounted each time the loop comes back to step 1, so they fly in again.
      key={`${piece.id}-${step === 0 ? "in" : "held"}`}
      transition={{ delay: step === 0 ? i * 0.06 : 0, duration, ease: EASE }}
    />
  ));
}

/** Step 2: threads from the gathered pieces to the lines they become. */
function Threads({ duration, step }: PartProps) {
  const shown = step >= 1;
  return LINES.map((line, i) => (
    <motion.path
      animate={{
        opacity: shown && step < 3 ? 1 : 0,
        pathLength: shown ? 1 : 0,
      }}
      className={
        line.warm
          ? "process-sequence__thread process-sequence__thread--warm"
          : "process-sequence__thread"
      }
      d={curve(i)}
      initial={false}
      key={line.id}
      transition={{ delay: shown ? i * 0.05 : 0, duration, ease: EASE }}
    />
  ));
}

/** Where a line is at a step: on its row, faded out by the screen, or on the page. */
const lineAt = (line: Line, i: number, step: number) => {
  const onPage = step >= 3 && line.keep;
  const dropped = step >= 2 && !line.keep;
  const set = keptIndex(i);
  if (onPage) {
    return {
      dropped,
      opacity: 1,
      width: (PAGE.width - 40) * (0.72 + (set % 3) * 0.14),
      x: PAGE.x + 20,
      y: PAGE.y + 50 + set * 28,
    };
  }
  const drawn = step >= 1 && step < 3;
  let opacity = 0;
  if (drawn) {
    opacity = dropped ? 0.22 : 1;
  }
  return {
    dropped,
    opacity,
    width: step >= 1 ? line.width : 0,
    x: LINE_X,
    y: lineY(i) - 2,
  };
};

/** Steps 2–4: each line is drawn, screened, then set on the page. */
function Lines({ duration, step }: PartProps) {
  return LINES.map((line, i) => {
    const { dropped, ...target } = lineAt(line, i, step);
    return (
      <motion.rect
        animate={target}
        className={lineClass(line, dropped)}
        height={4}
        initial={false}
        key={line.id}
        rx={2}
        transition={{
          delay: step === 1 ? 0.25 + i * 0.07 : i * 0.03,
          duration,
          ease: EASE,
        }}
      />
    );
  });
}

/** Step 2: a check beside each line as it is verified. */
function Checks({ duration, step }: PartProps) {
  return LINES.map((line, i) => {
    const shown = step >= 1 && step < 3 && !(step >= 2 && !line.keep);
    const x = LINE_X + line.width + 12;
    return (
      <motion.path
        animate={{ opacity: shown ? 1 : 0, pathLength: shown ? 1 : 0 }}
        className="process-sequence__check"
        d={`M ${x} ${lineY(i)} l 4 4 l 8 -9`}
        initial={false}
        key={line.id}
        transition={{
          delay: shown && step === 1 ? 0.9 + i * 0.08 : 0,
          duration: duration / 2,
        }}
      />
    );
  });
}

/** Step 3: the screen passing down the lines. */
function Screen({ duration, step }: PartProps) {
  const sweeping = step === 2 && duration > 0;
  return (
    <motion.rect
      animate={
        sweeping
          ? {
              opacity: [0, 1, 1, 0],
              y: [LINE_TOP - 16, lineY(LINES.length - 1) + 16],
            }
          : { opacity: 0, y: LINE_TOP - 16 }
      }
      className="process-sequence__screen"
      height={3}
      initial={false}
      rx={1.5}
      transition={{ duration: sweeping ? 1.6 : 0, ease: "easeInOut" }}
      width={236}
      x={LINE_X - 12}
    />
  );
}

/** Step 4: the page the kept lines are exported onto. */
function Page({ duration, step }: PartProps) {
  const shown = step >= 3;
  return (
    <>
      <motion.rect
        animate={{ opacity: shown ? 1 : 0, y: shown ? PAGE.y : PAGE.y + 16 }}
        className="process-sequence__page"
        height={PAGE.height}
        initial={false}
        rx={6}
        transition={{ duration, ease: EASE }}
        width={PAGE.width}
        x={PAGE.x}
      />
      <motion.rect
        animate={{ opacity: shown ? 1 : 0 }}
        className="process-sequence__heading"
        height={8}
        initial={false}
        rx={2}
        transition={{ delay: shown ? 0.3 : 0, duration }}
        width={92}
        x={PAGE.x + 20}
        y={PAGE.y + 22}
      />
    </>
  );
}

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
  stepMs = 3200,
}: ProcessSequenceProps) {
  const reduced = useReducedMotion();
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

  const duration = reduced ? 0 : 0.9;
  const current = PROCESS_STEPS[step] ?? PROCESS_STEPS[0];
  const parts = { duration, step };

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
        viewBox="0 0 600 340"
      >
        <Pieces {...parts} />
        <Threads {...parts} />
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
