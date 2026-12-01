import {
  animate,
  easeInOut,
  type MotionValue,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "motion/react";
import { createContext, useContext, useEffect } from "react";
import "./ManuscriptLines.css";

/**
 * The sign-in animation: research gathers, then becomes a manuscript.
 *
 * Small dark squares are bits of research. They turn up one at a time, far
 * apart, and drift in to gather loosely; they are not joined to each other.
 * Then, from each one that matters, a fine link grows out to the start of a
 * manuscript line, and the line is written from there, left to right. The
 * links stay: every line stays tied to the research it came from. The
 * manuscript takes a headline, holds, and the cycle
 * starts again. There is no page drawn: the lines are the document.
 *
 * Every element reads one clock, the cycle's progress, at its own keyframe
 * times, so the whole thing stays in step. With reduced motion it shows the
 * finished page, still.
 */

/** One cycle, in seconds. */
const CYCLE = 12;

/** Drawn in a fixed box; the SVG scales it to the panel. */
const VIEW = { h: 640, w: 1000 };

/** A node's square. */
const NODE = 10;

const TEXT = { w: 300, x: 610 };
const FIRST_LINE = 196;
const LINE_GAP = 38;

/** Each manuscript line, top to bottom: its length and its tone. */
const LINES: { length: number; tone?: "flag" }[] = [
  { length: 1 },
  { length: 0.93 },
  { length: 1, tone: "flag" },
  { length: 0.66 },
  { length: 1 },
  { length: 0.96 },
  { length: 1, tone: "flag" },
  { length: 0.58 },
  { length: 0.88 },
];

/** A fixed, repeatable scatter: the same picture on every load. */
const noise = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43_758.5453;
  return x - Math.floor(x);
};

/** The loose grid the research gathers on: one cell, and its field. */
const CELL = 13;
const FIELD = { cols: 16, rows: 22, x: 176, y: 196 };
/** How many bits of research turn up; LINES.length of them become lines. */
const COUNT = 44;

/** When each is found, how far apart, and how long it takes to settle. */
const FIRST_FOUND = 0.03;
const STAGGER = 0.0075;
const SETTLE = 0.07;
/** How far from its place a bit of research is found. */
const DRIFT = { x: 90, y: 70 };

interface Bit {
  /** When it is found, as a fraction of the cycle. */
  at: number;
  /** Where it is found, before it drifts into place. */
  fromX: number;
  fromY: number;
  /** The manuscript line it becomes, or null if it is left behind. */
  line: number | null;
  x: number;
  y: number;
}

/**
 * COUNT cells of the field, no two touching. The first LINES.length found
 * become lines, matched to them top to bottom so the links cross as little
 * as they can.
 */
const BITS: Bit[] = (() => {
  const cells: { col: number; row: number }[] = [];
  for (let n = 0; cells.length < COUNT && n < 4000; n += 1) {
    const col = Math.floor(noise(n) * FIELD.cols);
    const row = Math.floor(noise(n + 0.37) * FIELD.rows);
    const touching = cells.some(
      (c) => Math.abs(c.col - col) <= 1 && Math.abs(c.row - row) <= 1
    );
    if (!touching) {
      cells.push({ col, row });
    }
  }
  const order = cells
    .slice(0, LINES.length)
    .map((c, n) => ({ c, n }))
    .sort((p, q) => p.c.row - q.c.row || p.c.col - q.c.col);
  const lineOf = new Map(order.map(({ n }, line) => [n, line]));
  return cells.map(({ col, row }, n) => {
    const x = FIELD.x + col * CELL + (CELL - NODE) / 2;
    const y = FIELD.y + row * CELL + (CELL - NODE) / 2;
    return {
      at: FIRST_FOUND + n * STAGGER,
      fromX: x + (noise(n + 50) * 2 - 1) * DRIFT.x,
      fromY: y + (noise(n + 80) * 2 - 1) * DRIFT.y,
      line: lineOf.get(n) ?? null,
      x,
      y,
    };
  });
})();

/** The research that becomes each manuscript line, by line. */
const SOURCES: Bit[] = LINES.map(
  (_, line) => BITS.find((bit) => bit.line === line) as Bit
);

/** The research left behind recedes as the manuscript is written. */
const RECEDE: Frames<number> = [
  [0.4, 1],
  [0.62, 0.3],
];

/** A link from a bit of research to the start of its line. */
const link = (x1: number, y1: number, x2: number, y2: number) => {
  const pull = (x2 - x1) * 0.5;
  return `M ${x1} ${y1} C ${x1 + pull} ${y1} ${x2 - pull} ${y2} ${x2} ${y2}`;
};

/**
 * Keyframes over the cycle: [time 0–1, value] pairs. Each track is held at
 * both ends, so every element has a value from 0 to 1.
 */
type Frames<T> = [number, T][];

/**
 * The cycle's progress, 0 to 1. Every element reads this one clock, so a
 * paused tab pauses everything together and nothing drifts out of step.
 */
const Clock = createContext<MotionValue<number> | null>(null);

/** Where a still scene holds: the page finished, before the fade. */
const HOLD = 0.9;

function useTrack<T extends number | string>(frames: Frames<T>) {
  const clock = useContext(Clock);
  const full: Frames<T> = [...frames];
  if (full[0][0] > 0) {
    full.unshift([0, full[0][1]]);
  }
  const last = full.at(-1);
  if (last && last[0] < 1) {
    full.push([1, last[1]]);
  }
  return useTransform(
    clock as MotionValue<number>,
    full.map(([t]) => t),
    full.map(([, v]) => v),
    { ease: easeInOut }
  );
}

/** Off, then on over `span` of the cycle from `at`. */
const fadeIn = (at: number, span = 0.05): Frames<number> => [
  [at, 0],
  [at + span, 1],
];

/** The whole scene fades out at the end of a cycle, before it resets. */
const FADE: Frames<number> = [
  [0, 0],
  [0.02, 1],
  [0.93, 1],
  [0.99, 0],
];

function Research({ bit }: { bit: Bit }) {
  const opacity = useTrack(fadeIn(bit.at, 0.015));
  const x = useTrack([
    [bit.at, bit.fromX],
    [bit.at + SETTLE, bit.x],
  ]);
  const y = useTrack([
    [bit.at, bit.fromY],
    [bit.at + SETTLE, bit.y],
  ]);
  return (
    <motion.rect
      className={
        bit.line === null
          ? "manuscript-lines__node"
          : "manuscript-lines__node manuscript-lines__node--source"
      }
      height={NODE}
      style={{ opacity }}
      width={NODE}
      x={x}
      y={y}
    />
  );
}

/** The left-behind research, which recedes; the sources stay full. */
function LeftBehind() {
  return (
    <motion.g style={{ opacity: useTrack(RECEDE) }}>
      {BITS.filter((bit) => bit.line === null).map((bit) => (
        <Research bit={bit} key={`${bit.x}-${bit.y}`} />
      ))}
    </motion.g>
  );
}

/**
 * One manuscript line and the link that ties it to its research: the link
 * grows out of the square, then the line is written from where it lands.
 */
function Written({ line }: { line: number }) {
  const source = SOURCES[line];
  const { length, tone } = LINES[line];
  const y = FIRST_LINE + line * LINE_GAP;
  const linkAt = 0.4 + line * 0.024;
  const writeAt = linkAt + 0.05;

  const linkLength = useTrack(fadeIn(linkAt, 0.06));
  const linkOn = useTrack(fadeIn(linkAt, 0.005));
  const lineLength = useTrack(fadeIn(writeAt, 0.06));
  const lineOn = useTrack(fadeIn(writeAt, 0.005));
  const toned = tone === "flag" ? " manuscript-lines__ink--flag" : "";
  return (
    <>
      <motion.path
        className={
          tone === "flag"
            ? "manuscript-lines__link manuscript-lines__link--flag"
            : "manuscript-lines__link"
        }
        d={link(source.x + NODE, source.y + NODE / 2, TEXT.x - 6, y)}
        style={{ opacity: linkOn, pathLength: linkLength }}
      />
      <motion.path
        className={`manuscript-lines__ink${toned}`}
        d={`M ${TEXT.x} ${y} L ${TEXT.x + TEXT.w * length} ${y}`}
        style={{ opacity: lineOn, pathLength: lineLength }}
      />
    </>
  );
}

/** A rule drawn from `x` to `x + length` on `y`, between two times. */
const rule = (
  x: number,
  y: number,
  length: number,
  at: number,
  span: number
): Frames<string> => [
  [at, `M ${x} ${y} L ${x} ${y}`],
  [at + span, `M ${x} ${y} L ${x + length} ${y}`],
];

const HEADLINE = 0.72;

function Masthead() {
  const headline = useTrack(rule(TEXT.x, 128, 236, HEADLINE, 0.05));
  const headlineOn = useTrack(fadeIn(HEADLINE, 0.01));
  const byline = useTrack(rule(TEXT.x, 156, 128, HEADLINE + 0.03, 0.04));
  const bylineOn = useTrack(fadeIn(HEADLINE + 0.03, 0.01));
  return (
    <>
      <motion.path
        className="manuscript-lines__headline"
        d={headline}
        style={{ opacity: headlineOn }}
      />
      <motion.path
        className="manuscript-lines__byline"
        d={byline}
        style={{ opacity: bylineOn }}
      />
    </>
  );
}

function Scene() {
  return (
    <motion.g style={{ opacity: useTrack(FADE) }}>
      <Masthead />
      <LeftBehind />
      {SOURCES.map((bit, line) => (
        <Written key={`${bit.x}-${bit.y}`} line={line} />
      ))}
      {SOURCES.map((bit) => (
        <Research bit={bit} key={`${bit.x}-${bit.y}`} />
      ))}
    </motion.g>
  );
}

export interface ManuscriptLinesProps {
  className?: string;
}

export function ManuscriptLines({ className }: ManuscriptLinesProps) {
  const still = Boolean(useReducedMotion());
  const clock = useMotionValue(HOLD);
  useEffect(() => {
    if (still) {
      clock.set(HOLD);
      return;
    }
    const run = animate(clock, [0, 1], {
      duration: CYCLE,
      ease: "linear",
      repeat: Number.POSITIVE_INFINITY,
    });
    return () => run.stop();
  }, [clock, still]);

  return (
    <figure
      className={["manuscript-lines", className].filter(Boolean).join(" ")}
    >
      <figcaption className="manuscript-lines__caption">
        Bits of research are found and gather, and each one that matters is
        linked to the line of the manuscript it becomes.
      </figcaption>
      <svg
        aria-hidden
        className="manuscript-lines__stage"
        preserveAspectRatio="xMidYMid meet"
        viewBox={`0 0 ${VIEW.w} ${VIEW.h}`}
      >
        <Clock.Provider value={clock}>
          <Scene />
        </Clock.Provider>
      </svg>
    </figure>
  );
}
