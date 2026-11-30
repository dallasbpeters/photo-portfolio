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
 * The sign-in animation: a mind map that becomes a manuscript.
 *
 * Small dark squares are bits of research. They turn up one at a time,
 * scattered, and drift in to gather: first the root, then its topics, then
 * their points, each joined to the last by a branch as it settles. Then a
 * line runs out of every point and settles as a line of the manuscript,
 * while the map recedes behind it; the manuscript takes a headline and its
 * citations, holds, and the cycle starts again. There is no page drawn: the
 * lines are the document.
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

/** Lines that end in a citation mark. */
const CITED = [1, 3, 5, 7, 8];

/** The map's three depths, left to right. */
const COLUMN = { point: 360, root: 96, topic: 228 };

/** Each topic's points, by manuscript line: top to bottom, in order. */
const TOPICS = [
  [0, 1],
  [2, 3],
  [4, 5, 6],
  [7, 8],
];

/** A point's height: spread over the map's height, one per line. */
const pointY = (line: number) => 108 + line * 54;

const mean = (values: number[]) =>
  values.reduce((sum, v) => sum + v, 0) / values.length;

interface MapNode {
  /** When it is found, as a fraction of the cycle. */
  at: number;
  /** Where it is found, before it drifts into place. */
  fromX: number;
  fromY: number;
  x: number;
  y: number;
}

const found = (at: number, x: number, y: number, seed: number): MapNode => ({
  at,
  fromX: x + (noise(seed) * 2 - 1) * DRIFT.x,
  fromY: y + (noise(seed + 0.5) * 2 - 1) * DRIFT.y,
  x,
  y,
});

interface Branch {
  at: number;
  from: MapNode;
  to: MapNode;
}

/** When each is found: the root, the topics, then their points. */
const TOPIC_AT = 0.06;
const POINT_AT = 0.13;
const STAGGER = 0.016;
/** How long a found node takes to drift into place, then its branch to grow. */
const SETTLE = 0.05;
const GROW = 0.04;

/** A fixed, repeatable scatter: the same picture on every load. */
const noise = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43_758.5453;
  return x - Math.floor(x);
};

/** How far from its place a node is found. */
const DRIFT = { x: 90, y: 70 };

const ROOT = found(
  0.02,
  COLUMN.root,
  mean(TOPICS.map((points) => mean(points.map(pointY)))),
  1
);

/** The order the topics turn up in: not top to bottom. */
const TOPIC_ORDER = [1, 3, 0, 2];
const TOPIC_NODES: MapNode[] = TOPICS.map((points, t) =>
  found(
    TOPIC_AT + TOPIC_ORDER.indexOf(t) * STAGGER,
    COLUMN.topic,
    mean(points.map(pointY)),
    t + 10
  )
);

/** The order the points turn up in, by manuscript line. */
const POINT_ORDER = [4, 0, 7, 2, 5, 8, 1, 6, 3];
/** The points, indexed by the manuscript line each becomes. */
const POINT_NODES: MapNode[] = LINES.map((_, line) =>
  found(
    POINT_AT + POINT_ORDER.indexOf(line) * STAGGER,
    COLUMN.point,
    pointY(line),
    line + 20
  )
);

/** Each node's branch grows from its parent once it has settled. */
const branchTo = (from: MapNode, to: MapNode): Branch => ({
  at: to.at + SETTLE,
  from,
  to,
});

const BRANCHES: Branch[] = [
  ...TOPIC_NODES.map((to) => branchTo(ROOT, to)),
  ...TOPICS.flatMap((points, t) =>
    points.map((line) => branchTo(TOPIC_NODES[t], POINT_NODES[line]))
  ),
];

/** The map recedes behind the manuscript as the lines leave it. */
const RECEDE: Frames<number> = [
  [0.4, 1],
  [0.62, 0.28],
];

/** A mind-map branch: out of one node's right side, into the next's left. */
const branchPath = ({ from, to }: Branch) => {
  const x1 = from.x + NODE;
  const y1 = from.y + NODE / 2;
  const x2 = to.x;
  const y2 = to.y + NODE / 2;
  const pull = (x2 - x1) * 0.55;
  return `M ${x1} ${y1} C ${x1 + pull} ${y1} ${x2 - pull} ${y2} ${x2} ${y2}`;
};

/** A straight cubic from (x1, y) to (x2, y): the same shape as a thread. */
const straight = (x1: number, x2: number, y: number) =>
  `M ${x1} ${y} C ${x1 + (x2 - x1) / 3} ${y} ${x1 + ((x2 - x1) * 2) / 3} ${y} ${x2} ${y}`;

/** A thread from a point to the start of its page line. */
const thread = (x1: number, y1: number, x2: number, y2: number) => {
  const pull = (x2 - x1) * 0.45;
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

function Node({ node }: { node: MapNode }) {
  const opacity = useTrack(fadeIn(node.at, 0.015));
  const x = useTrack([
    [node.at, node.fromX],
    [node.at + SETTLE, node.x],
  ]);
  const y = useTrack([
    [node.at, node.fromY],
    [node.at + SETTLE, node.y],
  ]);
  return (
    <motion.rect
      className="manuscript-lines__node"
      height={NODE}
      style={{ opacity }}
      width={NODE}
      x={x}
      y={y}
    />
  );
}

function BranchLine({ branch }: { branch: Branch }) {
  const pathLength = useTrack(fadeIn(branch.at, GROW));
  const opacity = useTrack(fadeIn(branch.at, 0.005));
  return (
    <motion.path
      className="manuscript-lines__branch"
      d={branchPath(branch)}
      style={{ opacity, pathLength }}
    />
  );
}

function Thread({ line }: { line: number }) {
  const point = POINT_NODES[line];
  const { length, tone } = LINES[line];
  const sx = point.x + NODE;
  const sy = point.y + NODE / 2;
  const py = FIRST_LINE + line * LINE_GAP;
  const px2 = TEXT.x + TEXT.w * length;

  const leave = 0.38 + line * 0.024;
  const across = leave + 0.08;
  const land = across + 0.07;

  // Out of the point as a stub, across as a thread, onto the page flat.
  const d = useTrack([
    [leave, straight(sx, sx, sy)],
    [across, thread(sx, sy, TEXT.x, py)],
    [land, straight(TEXT.x, px2, py)],
  ]);
  const opacity = useTrack(fadeIn(leave, 0.01));
  return (
    <motion.path
      className={
        tone === "flag"
          ? "manuscript-lines__ink manuscript-lines__ink--flag"
          : "manuscript-lines__ink"
      }
      d={d}
      style={{ opacity }}
    />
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
const CITE = 0.78;

function Cite({ i, n }: { i: number; n: number }) {
  return (
    <motion.rect
      className="manuscript-lines__cite"
      height={7}
      style={{ opacity: useTrack(fadeIn(CITE + n * 0.015, 0.02)) }}
      width={7}
      x={TEXT.x + TEXT.w * LINES[i].length + 7}
      y={FIRST_LINE + i * LINE_GAP - 11}
    />
  );
}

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
      {CITED.map((i, n) => (
        <Cite i={i} key={i} n={n} />
      ))}
    </>
  );
}

function Scene() {
  return (
    <motion.g style={{ opacity: useTrack(FADE) }}>
      <Masthead />
      <motion.g style={{ opacity: useTrack(RECEDE) }}>
        {BRANCHES.map((branch) => (
          <BranchLine branch={branch} key={`${branch.to.x}-${branch.to.y}`} />
        ))}
        {[ROOT, ...TOPIC_NODES, ...POINT_NODES].map((node) => (
          <Node key={`${node.x}-${node.y}`} node={node} />
        ))}
      </motion.g>
      {LINES.map((_, line) => (
        <Thread key={pointY(line)} line={line} />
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
        Bits of research are found and gather into a connected map, and a line
        runs from each of its points to become a manuscript where every sentence
        is cited.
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
