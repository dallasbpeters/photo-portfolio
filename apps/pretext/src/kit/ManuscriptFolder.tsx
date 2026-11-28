import { useReducedMotion } from "motion/react";
import {
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import "./ManuscriptFolder.css";
import { Paper, Paragraph } from "./manuscriptPaper";
import {
  clamp,
  endingOf,
  FOLDER_AT,
  FOLDER_BACK,
  FOLDER_STEPS,
  frontOf,
  isFiled,
  PIECES,
  poseOf,
  SCENE,
  span,
  stepAt,
} from "./manuscriptScene";

/**
 * Loose pages, notes and scraps that drift, line up into a stack, drop into
 * a folder, and come out as a finished manuscript. It plays through once
 * when it is on screen. Drag across it, or use the slider or the steps, to
 * move through the story by hand.
 */
export interface ManuscriptFolderProps {
  /** Play through on its own when it comes into view. */
  autoPlay?: boolean;
  className?: string;
  /** Seconds for the play-through. */
  duration?: number;
  /** Hold at this point (0 the mess, 1 the manuscript); hides the controls. */
  progress?: number;
}

/** How long a step button takes to get there, in seconds. */
const STEP_TWEEN = 0.9;
/** The pause before the play-through starts, in ms. */
const START_DELAY = 700;
/** A press that moves less than this is a tap, not a drag, in px. */
const TAP = 4;

interface Tween {
  dur: number;
  from: number;
  start: number;
  to: number;
}

/** Where the manuscript's top edge starts (down in the folder) and ends. */
const MANUSCRIPT_TOP = { in: FOLDER_AT.mouth + 18, out: 30 } as const;

/**
 * The finished, clipped manuscript. It starts down inside the folder, under
 * the front, and rises out of the mouth. The caller clips it at the folder's
 * floor, so no part of it shows below the folder.
 */
function Manuscript({ p }: { p: number }) {
  const end = endingOf(p);
  const w = 212;
  const h = 268;
  const top =
    MANUSCRIPT_TOP.in + (MANUSCRIPT_TOP.out - MANUSCRIPT_TOP.in) * end.rise;
  const titleW = (w - 56) * end.lines;
  return (
    <g
      className="manuscript-folder__manuscript"
      transform={`translate(${FOLDER_AT.x} ${top + h / 2})`}
    >
      <rect
        className="manuscript-folder__sheet manuscript-folder__sheet--under"
        height={h}
        width={w}
        x={-w / 2 + 8}
        y={-h / 2 + 8}
      />
      <rect
        className="manuscript-folder__sheet manuscript-folder__sheet--under"
        height={h}
        width={w}
        x={-w / 2 + 4}
        y={-h / 2 + 4}
      />
      <rect
        className="manuscript-folder__sheet"
        height={h}
        width={w}
        x={-w / 2}
        y={-h / 2}
      />
      <text
        className="manuscript-folder__kicker"
        x={-w / 2 + 28}
        y={-h / 2 + 44}
      >
        FINAL MANUSCRIPT
      </text>
      <rect
        className="manuscript-folder__title"
        height={6}
        rx={1}
        width={titleW}
        x={-w / 2 + 28}
        y={-h / 2 + 60}
      />
      <rect
        className="manuscript-folder__title"
        height={6}
        rx={1}
        width={titleW * 0.66}
        x={-w / 2 + 28}
        y={-h / 2 + 72}
      />
      <rect
        className="manuscript-folder__rule"
        height={1.5}
        width={(w - 56) * end.lines}
        x={-w / 2 + 28}
        y={-h / 2 + 100}
      />
      <g opacity={end.lines}>
        <Paragraph lines={8} w={w - 56} x={-w / 2 + 28} y={-h / 2 + 114} />
        <Paragraph
          indent={12}
          lines={9}
          seed={4}
          w={w - 56}
          x={-w / 2 + 28}
          y={-h / 2 + 114 + 8 * 6.5 + 7}
        />
      </g>
      <rect
        className="manuscript-folder__clip"
        height={22}
        rx={3}
        width={64}
        x={-32}
        y={-h / 2 - 11}
      />
    </g>
  );
}

/** The folder's back: the kit icon's tabbed outline, filled. */
function FolderBack() {
  return (
    <>
      <path className="manuscript-folder__folder-fill" d={FOLDER_BACK.fill} />
      <path className="manuscript-folder__folder-line" d={FOLDER_BACK.line} />
    </>
  );
}

/**
 * The front: the icon's tipped-open flap, which shuts flat. Its dot turns
 * mint when the papers are in, and becomes a ticked seal at the end.
 */
function FolderFront({ p }: { p: number }) {
  const { dot, path } = frontOf(p);
  const ready = span(p, 0.64, 0.72);
  const { check } = endingOf(p);
  const r = 5 + ready * 2 + check * 9;
  return (
    <>
      <path className="manuscript-folder__folder-front" d={path} />
      <circle className="manuscript-folder__dot" cx={dot.x} cy={dot.y} r={r} />
      <circle
        className="manuscript-folder__dot manuscript-folder__dot--ready"
        cx={dot.x}
        cy={dot.y}
        opacity={ready}
        r={r}
      />
      {check > 0 && (
        <path
          className="manuscript-folder__tick"
          d={`M${dot.x - 7} ${dot.y} l5 5 l10 -11`}
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={1 - check}
        />
      )}
    </>
  );
}

const useInView = (ref: React.RefObject<Element | null>) => {
  const [seen, setSeen] = useState(false);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) {
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        const on = Boolean(entry?.isIntersecting);
        setInView(on);
        if (on) {
          setSeen(true);
        }
      },
      { threshold: 0.5 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return { inView, seen };
};

export function ManuscriptFolder({
  autoPlay = true,
  className,
  duration = 6,
  progress,
}: ManuscriptFolderProps) {
  const reduced = Boolean(useReducedMotion());
  const held = progress !== undefined;
  const figureRef = useRef<HTMLElement>(null);
  const inFolderId = useId();
  const { inView, seen } = useInView(figureRef);
  const [p, setP] = useState(() => {
    if (held) {
      return clamp(progress);
    }
    return reduced ? 1 : 0;
  });
  const [clock, setClock] = useState(0);
  const pRef = useRef(p);
  const tween = useRef<Tween | null>(null);
  const drag = useRef<{ moved: boolean; p0: number; x0: number } | null>(null);

  const show = useCallback((next: number) => {
    pRef.current = next;
    setP(next);
  }, []);

  const goTo = (to: number, dur: number, delay = 0) => {
    if (reduced) {
      tween.current = null;
      show(to);
      return;
    }
    tween.current = {
      dur: dur * 1000,
      from: pRef.current,
      start: performance.now() + delay,
      to,
    };
  };

  useEffect(() => {
    if (held) {
      show(clamp(progress));
    }
  }, [held, progress, show]);

  // The play-through, once, the first time it is on screen.
  // biome-ignore lint/correctness/useExhaustiveDependencies: goTo reads refs; it starts once.
  useEffect(() => {
    if (seen && autoPlay && !held && !reduced && pRef.current === 0) {
      goTo(1, duration, START_DELAY);
    }
  }, [seen]);

  // One frame loop while it is on screen: tweens, and the mess drifting.
  useEffect(() => {
    if (!inView || reduced || held) {
      return;
    }
    let frame = 0;
    const tick = (now: number) => {
      const tw = tween.current;
      if (tw && now >= tw.start) {
        const k = clamp((now - tw.start) / tw.dur);
        show(tw.from + (tw.to - tw.from) * k);
        if (k >= 1) {
          tween.current = null;
        }
      }
      if (pRef.current < 0.2) {
        setClock(now / 1000);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [inView, reduced, held, show]);

  const onPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (held) {
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { moved: false, p0: pRef.current, x0: e.clientX };
  };

  const onPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (!d) {
      return;
    }
    const dx = e.clientX - d.x0;
    if (!d.moved && Math.abs(dx) < TAP) {
      return;
    }
    d.moved = true;
    tween.current = null;
    const width = e.currentTarget.getBoundingClientRect().width || 1;
    show(clamp(d.p0 + dx / width));
  };

  const onPointerUp = () => {
    const d = drag.current;
    drag.current = null;
    if (d && !d.moved) {
      // A tap plays the rest, or plays it again from the mess.
      if (pRef.current >= 1) {
        show(0);
        goTo(1, duration, 300);
      } else {
        goTo(1, duration * (1 - pRef.current));
      }
    }
  };

  const step = stepAt(p);
  const filed = isFiled(p);
  const { papersOut } = endingOf(p);
  const pieces = (
    <g className="manuscript-folder__pieces" opacity={1 - papersOut}>
      {PIECES.map((piece, i) => {
        const pose = poseOf(piece, i, p, clock);
        return (
          <g
            key={piece.id}
            transform={`translate(${pose.x.toFixed(2)} ${pose.y.toFixed(2)}) rotate(${pose.r.toFixed(2)})`}
          >
            <Paper piece={piece} />
          </g>
        );
      })}
    </g>
  );

  return (
    <figure
      className={["manuscript-folder", className].filter(Boolean).join(" ")}
      ref={figureRef}
    >
      <svg
        aria-label={`From loose notes to a finished manuscript: ${FOLDER_STEPS[step]?.label}`}
        className="manuscript-folder__scene"
        onPointerCancel={() => {
          drag.current = null;
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        role="img"
        viewBox={`0 0 ${SCENE.width} ${SCENE.height}`}
      >
        <defs>
          <clipPath id={inFolderId}>
            <rect height={FOLDER_AT.floor} width={SCENE.width} x={0} y={0} />
          </clipPath>
        </defs>
        <FolderBack />
        {filed && papersOut < 1 && pieces}
        {papersOut > 0 && (
          <g clipPath={`url(#${inFolderId})`}>
            <Manuscript p={p} />
          </g>
        )}
        <FolderFront p={p} />
        {!filed && pieces}
      </svg>
      {held ? null : (
        <div className="manuscript-folder__controls">
          <ol className="manuscript-folder__steps">
            {FOLDER_STEPS.map((s, i) => (
              <li key={s.label}>
                <button
                  aria-current={i === step ? "step" : undefined}
                  className="manuscript-folder__step"
                  onClick={() => goTo(s.at, STEP_TWEEN)}
                  type="button"
                >
                  {s.label}
                </button>
              </li>
            ))}
          </ol>
          <input
            aria-label="From mess to manuscript"
            className="manuscript-folder__range"
            max={100}
            min={0}
            onChange={(e) => {
              tween.current = null;
              show(Number(e.currentTarget.value) / 100);
            }}
            type="range"
            value={Math.round(p * 100)}
          />
        </div>
      )}
    </figure>
  );
}
