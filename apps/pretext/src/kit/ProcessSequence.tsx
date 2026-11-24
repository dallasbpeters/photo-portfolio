import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import {
  AXIS_Y,
  FIGURE,
  foundAt,
  noise,
  PAGE,
  PAGE_LINES,
  PLOT,
  PLOT_MIDDLE,
  POOLED,
  rowY,
  STEP,
  STUDIES,
  type Study,
  toX,
  VIEW,
} from "./forestPlan";
import "./ProcessSequence.css";

/**
 * What Pretext does, as a forest plot drawn on blueprint paper. Studies
 * are found one by one, in uneven bursts; their intervals are drawn as
 * they are checked; a screen passes and sets aside the studies that don't
 * qualify; the pooled result lands as a diamond. Then a page comes up
 * under the plot and the plot settles onto it as a figure, with its
 * caption and the text round it: the finished document.
 *
 * The parts move only by transform and opacity; colours are set by the
 * step in CSS. The loop pauses while the tab is hidden; with reduced
 * motion the finished page shows, still.
 */

export const PROCESS_STEPS = [
  "Collect the studies",
  "Check each one",
  "Screen the evidence",
  "Export the document",
] as const;

/** How long each step holds, then the clear before the next loop. */
const STEP_MS = [2800, 1800, 2600, 5200, 700] as const;
/** One easing for everything that settles: fast, then slowing into place. */
const SETTLE = [0.22, 1, 0.36, 1] as const;
const QUICK = 0.35;
const BASE = 0.6;
const SLOW = 0.9;
/** How long finding the studies takes, all told. */
const FIND = 2.1;
/** How long the screen takes to pass down the plot. */
const SWEEP = 1.3;
/** When the diamond lands, once the screen has passed. */
const POOL_AT = SWEEP + 0.2;
const STEP_NAMES = ["collect", "check", "screen", "export", "clear"] as const;

/** Snap to the end state, or ease there after `delay` seconds. */
const timing = (instant: boolean, delay = 0, duration = BASE) =>
  instant ? { duration: 0 } : { delay, duration, ease: SETTLE };

interface RowProps {
  i: number;
  instant: boolean;
  step: number;
  study: Study;
}

function StudyRow({ i, instant, step, study }: RowProps) {
  const y = rowY(i);
  const x = toX(study.effect);
  const found = step < STEP.clear;
  const drawn = step >= STEP.check && step < STEP.clear;
  const out = study.excluded && step >= STEP.screen && step < STEP.clear;
  let rowDelay = 0;
  if (step === STEP.collect) {
    rowDelay = foundAt(i, FIND);
  } else if (step === STEP.screen) {
    // As the screen passes its row.
    rowDelay = ((y - PLOT.top) / (AXIS_Y - PLOT.top)) * SWEEP;
  }
  return (
    <motion.g
      animate={{ opacity: out ? 0.22 : 1 }}
      className={out ? "process-sequence__row is-out" : "process-sequence__row"}
      initial={false}
      transition={timing(instant, rowDelay, QUICK)}
    >
      <motion.text
        animate={{ opacity: found ? 1 : 0 }}
        className="process-sequence__label"
        initial={false}
        transition={timing(instant, rowDelay, 0.1)}
        x={PLOT.labelX}
        y={y + 4}
      >
        {study.label}
      </motion.text>
      <motion.line
        animate={{ scaleX: drawn ? 1 : 0 }}
        className="process-sequence__interval"
        initial={false}
        style={{ originX: 0.5, transformBox: "fill-box" }}
        transition={timing(
          instant,
          step === STEP.check ? noise(i * 1.7) * 0.8 : 0
        )}
        x1={toX(study.effect - study.half)}
        x2={toX(study.effect + study.half)}
        y1={y}
        y2={y}
      />
      <motion.rect
        animate={{ opacity: found ? 1 : 0 }}
        className="process-sequence__estimate"
        height={study.size}
        initial={false}
        transition={timing(instant, rowDelay, 0.08)}
        width={study.size}
        x={x - study.size / 2}
        y={y - study.size / 2}
      />
    </motion.g>
  );
}

/** The axis, the line of no effect, and what each side favours. */
function Frame() {
  const zero = toX(0);
  return (
    <g>
      <line
        className="process-sequence__zero"
        x1={zero}
        x2={zero}
        y1={PLOT.top - 6}
        y2={AXIS_Y}
      />
      <line
        className="process-sequence__axis"
        x1={PLOT.left}
        x2={PLOT.right}
        y1={AXIS_Y}
        y2={AXIS_Y}
      />
      <text className="process-sequence__caption" x={PLOT.left} y={AXIS_Y + 18}>
        favours early
      </text>
      <text
        className="process-sequence__caption"
        textAnchor="end"
        x={PLOT.right}
        y={AXIS_Y + 18}
      >
        favours late
      </text>
    </g>
  );
}

function Diamond({ instant, step }: { instant: boolean; step: number }) {
  const pooled = step >= STEP.screen && step < STEP.clear;
  const left = toX(POOLED.effect - POOLED.half);
  const right = toX(POOLED.effect + POOLED.half);
  const middle = toX(POOLED.effect);
  const { y } = POOLED;
  return (
    <motion.path
      animate={{ opacity: pooled ? 1 : 0, scaleY: pooled ? 1 : 0 }}
      className="process-sequence__pooled"
      d={`M${left},${y} L${middle},${y - 9} L${right},${y} L${middle},${y + 9}Z`}
      initial={false}
      style={{ originY: 0.5, transformBox: "fill-box" }}
      transition={timing(instant, step === STEP.screen ? POOL_AT : 0)}
    />
  );
}

/** The screen passing down the plot. */
function Screen({ step }: { step: number }) {
  const sweeping = step === STEP.screen;
  return (
    <motion.rect
      animate={
        sweeping
          ? { opacity: [0, 1, 1, 0], y: [PLOT.top - 10, AXIS_Y] }
          : { opacity: 0, y: PLOT.top - 10 }
      }
      className="process-sequence__screen"
      height={2}
      initial={false}
      transition={{ duration: sweeping ? SWEEP : 0, ease: "easeInOut" }}
      width={PLOT.right - PLOT.labelX + 12}
      x={PLOT.labelX - 6}
    />
  );
}

/** The page the plot settles onto, and its text round the figure. */
function Page({ instant, step }: { instant: boolean; step: number }) {
  const shown = step === STEP.export;
  return (
    <>
      <motion.rect
        animate={{ opacity: shown ? 1 : 0, y: shown ? 0 : 24 }}
        className="process-sequence__page"
        height={PAGE.height}
        initial={false}
        transition={timing(instant, 0, SLOW)}
        width={PAGE.width}
        x={PAGE.x}
        y={PAGE.y}
      />
      {PAGE_LINES.map((line, k) => (
        <motion.rect
          animate={{ opacity: shown ? 1 : 0, scaleX: shown ? 1 : 0 }}
          className={
            line.accent
              ? "process-sequence__rule process-sequence__rule--accent"
              : "process-sequence__rule"
          }
          height={line.accent ? 6 : 4}
          initial={false}
          key={`${line.x}-${line.y}`}
          style={{ originX: 0, transformBox: "fill-box" }}
          transition={timing(instant, shown ? 0.7 + k * 0.07 : 0, BASE)}
          width={line.width}
          x={line.x}
          y={line.y}
        />
      ))}
    </>
  );
}

/** Steps on, one at a time, but not while the tab is hidden. */
const useLoop = (held: number | null) => {
  const [playing, setPlaying] = useState(0);
  const [visible, setVisible] = useState(
    () => typeof document === "undefined" || !document.hidden
  );
  useEffect(() => {
    const onChange = () => setVisible(!document.hidden);
    document.addEventListener("visibilitychange", onChange);
    return () => document.removeEventListener("visibilitychange", onChange);
  }, []);
  useEffect(() => {
    if (held !== null || !visible) {
      return;
    }
    const timer = window.setTimeout(
      () => setPlaying((s) => (s + 1) % STEP_MS.length),
      STEP_MS[playing] ?? STEP_MS[0]
    );
    return () => window.clearTimeout(timer);
  }, [held, playing, visible]);
  return held ?? playing;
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
  const step = useLoop(heldStep ?? (reduced ? STEP.export : null));
  const instant = reduced || heldStep !== undefined;
  const onPage = step === STEP.export;
  const cleared = step === STEP.clear;
  // The plot shrinks about its middle onto the figure's place on the page.
  const figure = onPage
    ? {
        opacity: 1,
        scale: FIGURE.scale,
        x: FIGURE.x - PLOT_MIDDLE.x,
        y: FIGURE.y - PLOT_MIDDLE.y,
      }
    : { opacity: cleared ? 0 : 1, scale: 1, x: 0, y: 0 };

  return (
    <figure
      className={
        className ? `process-sequence ${className}` : "process-sequence"
      }
      data-step={STEP_NAMES[step]}
    >
      <svg
        aria-label={`How Pretext works: ${PROCESS_STEPS.join(", ").toLowerCase()}.`}
        className="process-sequence__art"
        role="img"
        viewBox={`0 0 ${VIEW.width} ${VIEW.height}`}
      >
        <Page instant={instant} step={step} />
        <motion.g
          animate={figure}
          initial={false}
          style={{ originX: 0.5, originY: 0.5, transformBox: "fill-box" }}
          transition={
            cleared
              ? timing(instant, 0, QUICK)
              : timing(instant, onPage ? 0.15 : 0, SLOW)
          }
        >
          <Frame />
          {STUDIES.map((study, i) => (
            <StudyRow
              i={i}
              instant={instant}
              key={study.label}
              step={step}
              study={study}
            />
          ))}
          <Diamond instant={instant} step={step} />
          {instant ? null : <Screen step={step} />}
        </motion.g>
      </svg>
    </figure>
  );
}
