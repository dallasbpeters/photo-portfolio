import { motion, useReducedMotion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { ProcessSheet } from "./ProcessSheet";
import { measurePageLines, type PageLine } from "./processLines";
import "./ProcessSequence.css";

/**
 * What Pretext does, as one loop, told with blocks that are the page's own
 * lines. Each row of blocks is one line of the finished page, as long as
 * that line: scattered blocks are collected into a stack, fly out to build
 * the rows (each checked), the rows are screened (the extra ones dropped),
 * and the kept rows land on their lines of a printed page and turn into
 * the text, line by line. For the sign-in screen. With reduced motion it
 * holds on the printed page.
 */

export const PROCESS_STEPS = [
  "Collect the pieces",
  "Assemble and check",
  "Screen the evidence",
  "Export the document",
] as const;

/** How long each step holds; the page holds longest, to be read. */
const STEP_MS = [3400, 4400, 3200, 7600] as const;
const LAST_STEP = PROCESS_STEPS.length - 1;
const EASE = [0.22, 1, 0.36, 1] as const;

const VIEW = { height: 640, width: 800 };
/** The printed sheet: A4, 1 : √2, in the middle of the scene. */
const SHEET = { height: 610, width: 431, x: 185, y: 15 };

/* ------------------------------------------------------------------ rows */

interface RowPlan {
  accent: boolean;
  /** How many blocks build it. */
  blocks: number;
  id: string;
  /** Kept rows are lines of the page; the rest are screened out. */
  line: PageLine | null;
  width: number;
  x: number;
}

const BLOCK = { gap: 2, height: 8, target: 18 };
/** After which kept lines an extra row is drafted, to be screened out. */
const EXTRA_AFTER = [3, 8, 13, 19] as const;
const EXTRA_WIDTHS = [0.62, 0.84, 0.48, 0.7] as const;

const planRows = (lines: PageLine[]): RowPlan[] => {
  const textX = Math.min(...lines.map((l) => l.x));
  const textWidth = Math.max(...lines.map((l) => l.x + l.width)) - textX;
  const rows: RowPlan[] = [];
  lines.forEach((line, i) => {
    rows.push({
      accent: line.accent,
      blocks: Math.max(2, Math.round(line.width / BLOCK.target)),
      id: line.id,
      line,
      width: line.width,
      x: line.x,
    });
    const extra = EXTRA_AFTER.indexOf(i as (typeof EXTRA_AFTER)[number]);
    if (extra >= 0) {
      const width = textWidth * (EXTRA_WIDTHS[extra] ?? 0.6);
      rows.push({
        accent: false,
        blocks: Math.round(width / BLOCK.target),
        id: `extra-${extra}`,
        line: null,
        width,
        x: textX,
      });
    }
  });
  return rows;
};

/** The drafted rows, evenly down the middle of the scene. */
const draftY = (r: number, count: number) => {
  const gap = Math.min(24, (VIEW.height - 80) / count);
  return (VIEW.height - (count - 1) * gap) / 2 + r * gap;
};

interface BlockPlan {
  /** Its place in its row. */
  c: number;
  id: string;
  /** Its place in reading order, across every row. */
  order: number;
  r: number;
  row: RowPlan;
}

const planBlocks = (rows: RowPlan[]): BlockPlan[] => {
  const starts = rows.map((_, r) =>
    rows.slice(0, r).reduce((n, row) => n + row.blocks, 0)
  );
  return rows.flatMap((row, r) =>
    Array.from({ length: row.blocks }, (_, c) => ({
      c,
      id: `${row.id}-${c}`,
      order: (starts[r] ?? 0) + c,
      r,
      row,
    }))
  );
};

/* ----------------------------------------------------------------- where */

const STACK = { gap: 2, size: 11 };

const noise = (n: number) => {
  const x = Math.sin(n * 12.9898) * 43_758.5453;
  return x - Math.floor(x);
};

/** A scattered starting place for block `i`: spread, tilted, repeatable. */
const scatter = (i: number) => ({
  rotate: Math.round(noise(i + 0.5) * 90 - 45),
  x: Math.round(noise(i + 0.1) * (VIEW.width - 20) + 10),
  y: Math.round(noise(i + 0.3) * (VIEW.height - 20) + 10),
});

/** Block `i` of `count` in the collected stack: one tidy grid, centred. */
const stackSpot = (i: number, count: number) => {
  const columns = Math.ceil(Math.sqrt(count * 1.8));
  const rows = Math.ceil(count / columns);
  const step = STACK.size + STACK.gap;
  return {
    x: (VIEW.width - columns * step) / 2 + (i % columns) * step,
    y: (VIEW.height - rows * step) / 2 + Math.floor(i / columns) * step,
  };
};

/** A block's slice of its row: the row's width shared out, gaps between. */
const slice = (row: RowPlan, c: number, x: number, width: number) => {
  const w = (width - (row.blocks - 1) * BLOCK.gap) / row.blocks;
  return { width: w, x: x + c * (w + BLOCK.gap) };
};

interface Scene {
  blocks: BlockPlan[];
  /** Kept rows, in page order: the line each wipes in at. */
  kept: Map<string, number>;
  rows: RowPlan[];
}

const blockAt = (block: BlockPlan, scene: Scene, step: number) => {
  const { row } = block;
  if (step === 0) {
    const spot = stackSpot(block.order, scene.blocks.length);
    return { height: STACK.size, opacity: 1, width: STACK.size, ...spot };
  }
  if (step === 3) {
    // On its line of the page, at the height of the text it becomes.
    if (!row.line) {
      return {
        height: BLOCK.height,
        opacity: 0,
        ...slice(row, block.c, row.x, row.width),
        y: 0,
      };
    }
    const height = Math.max(4, row.line.height * 0.42);
    return {
      height,
      opacity: 1,
      ...slice(row, block.c, row.line.x, row.line.width),
      y: row.line.y + (row.line.height - height) / 2,
    };
  }
  const dropped = step === 2 && !row.line;
  const { width, x } = slice(row, block.c, row.x, row.width);
  return {
    height: BLOCK.height,
    opacity: dropped ? 0.2 : 1,
    width,
    x: x - (dropped ? 16 : 0),
    y: draftY(block.r, scene.rows.length),
  };
};

const toneOf = (row: RowPlan, step: number) => {
  if (step === 0) {
    return "process-sequence__block";
  }
  if (step === 2 && !row.line) {
    return "process-sequence__block process-sequence__block--dropped";
  }
  return row.accent
    ? "process-sequence__block process-sequence__block--accent"
    : "process-sequence__block process-sequence__block--set";
};

/** When line `k` of the page wipes in, and its blocks fade into it. */
const lineAt = (k: number) => 0.9 + k * 0.11;

/* ----------------------------------------------------------------- parts */

interface PartProps {
  cycle: number;
  duration: number;
  reduced: boolean;
  scene: Scene;
  step: number;
}

function Blocks({ cycle, duration, scene, step }: PartProps) {
  return scene.blocks.map((block) => {
    const start = scatter(block.order);
    const target = blockAt(block, scene, step);
    const k = scene.kept.get(block.row.id);
    const morphing = step === 3 && k !== undefined;
    const delay =
      step === 0 || step === 1
        ? block.order * (1.6 / scene.blocks.length)
        : block.r * 0.03;
    return (
      <motion.rect
        animate={{
          ...target,
          opacity: morphing ? [1, 1, 0] : target.opacity,
          rotate: 0,
          scale: 1,
        }}
        className={toneOf(block.row, step)}
        initial={{
          height: STACK.size,
          opacity: 0,
          rotate: start.rotate,
          scale: 0.4,
          width: STACK.size,
          x: start.x,
          y: start.y,
        }}
        // Remounted each loop, so the blocks fly in from scattered again.
        key={`${block.id}-${cycle}`}
        style={{ transformBox: "fill-box", transformOrigin: "center" }}
        transition={{
          delay,
          duration,
          ease: EASE,
          opacity: morphing
            ? { delay: lineAt(k), duration: 0.5, times: [0, 0.4, 1] }
            : { delay, duration: duration / 2 },
        }}
      />
    );
  });
}

/** Step 2: a check at the end of each row once it is built. */
function Checks({ duration, scene, step }: PartProps) {
  const perBlock = 1.6 / scene.blocks.length;
  return scene.rows.map((row, r) => {
    const shown = (step === 1 || step === 2) && !(step === 2 && !row.line);
    const last = scene.blocks.reduce(
      (at, block) => (block.r === r ? block.order : at),
      0
    );
    const x = row.x + row.width + 10;
    const y = draftY(r, scene.rows.length) + 4;
    return (
      <motion.path
        animate={{ opacity: shown ? 1 : 0, pathLength: shown ? 1 : 0 }}
        className="process-sequence__check"
        d={`M ${x} ${y - 1} l 3 3 l 7 -8`}
        initial={false}
        key={row.id}
        transition={{
          delay: shown && step === 1 ? last * perBlock + 0.6 : 0,
          duration: duration / 2,
        }}
      />
    );
  });
}

/** Step 3: the screen passing down the rows. */
function Screen({ reduced, scene, step }: PartProps) {
  const sweeping = step === 2 && !reduced;
  const top = draftY(0, scene.rows.length) - 14;
  const bottom = draftY(scene.rows.length - 1, scene.rows.length) + 18;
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
 * Step 4: the printed sheet. Each line of its text is under a cover of
 * paper that wipes away, left to right, as that line's blocks fade.
 */
function Sheet({
  duration,
  pageRef,
  reduced,
  scene,
  step,
}: PartProps & { pageRef: React.RefObject<HTMLDivElement | null> }) {
  const shown = step === 3;
  const lines = scene.rows.filter((row) => row.line);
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
        <div className="process-sequence__print" ref={pageRef}>
          <ProcessSheet />
        </div>
      </foreignObject>
      {lines.map((row, k) => {
        const line = row.line as PageLine;
        const wiped = shown || reduced;
        return (
          <motion.rect
            animate={{
              width: wiped ? 0 : line.width + 4,
              x: wiped ? line.x + line.width + 2 : line.x - 2,
            }}
            className="process-sequence__paper"
            height={line.height + 2}
            initial={false}
            key={row.id}
            transition={{
              delay: shown && !reduced ? lineAt(k) + 0.15 : 0,
              duration: shown && !reduced ? 0.45 : 0,
              ease: "easeInOut",
            }}
            y={line.y - 1}
          />
        );
      })}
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
  const [lines, setLines] = useState<PageLine[] | null>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const held = heldStep ?? (reduced ? LAST_STEP : null);
  const step = held ?? playing;

  // The page's lines, measured once its type has loaded.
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

  useEffect(() => {
    if (held !== null || !lines) {
      return;
    }
    const timer = window.setTimeout(() => {
      if (playing === LAST_STEP) {
        setCycle((n) => n + 1);
      }
      setPlaying((s) => (s + 1) % PROCESS_STEPS.length);
    }, STEP_MS[playing] ?? STEP_MS[0]);
    return () => window.clearTimeout(timer);
  }, [held, lines, playing]);

  const scene = useMemo<Scene>(() => {
    const rows = lines?.length ? planRows(lines) : [];
    const kept = new Map(
      rows.filter((row) => row.line).map((row, k) => [row.id, k] as const)
    );
    return { blocks: planBlocks(rows), kept, rows };
  }, [lines]);
  const parts = {
    cycle,
    duration: reduced ? 0 : 0.9,
    reduced,
    scene,
    step,
  };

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
        <Sheet {...parts} pageRef={pageRef} />
        <Blocks {...parts} />
        <Checks {...parts} />
        <Screen {...parts} />
      </svg>
    </figure>
  );
}
