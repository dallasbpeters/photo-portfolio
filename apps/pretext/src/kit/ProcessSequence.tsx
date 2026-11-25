import { useReducedMotion } from "motion/react";
import {
  type CSSProperties,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import "./ProcessSequence.css";
import { SCRAMBLE, useScramble } from "./processScramble";

/** The four beats of the story, for the gallery and the caption. */
export const PROCESS_STEPS = ["Collect", "Edit", "Assemble", "Ship"];

export interface ProcessSequenceProps {
  className?: string;
  /** Hold on one beat (0–3) instead of playing. */
  step?: number;
}

/** One cell of the blueprint grid, in px. A line of body text is two. */
const CELL = 14;
const LINE = CELL * 2;
/** The widest the page gets, in cells. */
const PAGE_CELLS = 40;

type Kind = "cut" | "keep" | "mark";

interface Source {
  kind: Kind;
  text: string;
}

/** The body paragraph, in reading order. A trailing * marks a highlight. */
const PARAGRAPH: Source[] = (
  "Import your search, screen* every record and read the full text in one " +
  "place. Pretext drafts* each section with you, and every sentence links* " +
  "back to the paper it came from."
)
  .split(" ")
  .map((w) =>
    w.endsWith("*")
      ? { kind: "mark", text: w.slice(0, -1) }
      : { kind: "keep", text: w }
  );

/** Words that are collected, then struck out. */
const CUTS: Source[] = [
  "maybe",
  "roughly",
  "obviously",
  "very",
  "some",
  "basically",
].map((text) => ({ kind: "cut", text }));

const SOURCES = [...PARAGRAPH, ...CUTS];
const MARKS = PARAGRAPH.flatMap((w, i) => (w.kind === "mark" ? [i] : []));
const CUT_AT = CUTS.map((_, i) => PARAGRAPH.length + i);

/** The edits, in order: cuts and highlights, interleaved. */
const EDITS = [
  CUT_AT[0],
  MARKS[0],
  CUT_AT[1],
  CUT_AT[2],
  MARKS[1],
  CUT_AT[3],
  CUT_AT[4],
  MARKS[2],
  CUT_AT[5],
];

/** The page around the paragraph: its masthead, headline and figures. */
const STATS = [
  ["6", "Stages"],
  ["1,284", "Screened"],
  ["62", "Included"],
  ["100%", "Cited"],
];

/** Today, as the page's dateline: the article is written the day you sign in. */
const TODAY = new Date().toLocaleDateString("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

/**
 * What the assistant says it is doing, beat by beat, on the grid's bottom
 * edge: [from, to, words]. The last line stays.
 */
const STATUS: [number, number, string][] = [
  [0.3, 7.4, "Reading 39 sources"],
  [7.4, 11.6, "Cutting hedges, flagging claims"],
  [11.6, 14.0, "Assembling the paragraph"],
  [14.0, 16.6, "Checking each claim against its paper"],
  [16.6, 23.4, "Ready · every sentence cited"],
];

/** The timeline, in seconds. It plays once and ends on the page. */
const T = {
  check: 16.0,
  edit: 7.6,
  editEach: 0.4,
  in: 0.5,
  inEach: 0.16,
  letter: 0.03,
  move: 11.8,
  moveEach: 0.03,
  scan: 14.2,
  ship: 16.8,
};

/** Where each held step freezes the timeline. */
const HOLD = [7.2, 11.6, 15.0, 22.0];

/** A repeatable 0–1 value for a seed. */
const noise = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43_758.5453;
  return x - Math.floor(x);
};

const s = (n: number) => `${n.toFixed(3)}s`;
const px = (n: number) => `${Math.round(n)}px`;
const vars = (v: Record<string, string | number>) => v as CSSProperties;

interface Metrics {
  pageHeight: number;
  pageWidth: number;
  /** The paragraph's box inside the page. */
  para: { h: number; w: number; x: number; y: number };
  /** Each paragraph word's place inside the page. */
  places: { x: number; y: number }[];
  /** Each source word's width. */
  widths: number[];
}

interface Box {
  h: number;
  w: number;
  x: number;
  y: number;
}

const overlaps = (a: Box, b: Box) =>
  a.x < b.x + b.w + CELL &&
  b.x < a.x + a.w + CELL &&
  a.y < b.y + b.h &&
  b.y < a.y + a.h;

/** Scatter the words over the figure on whole cells, without overlap. */
const scatter = (
  widths: number[],
  width: number,
  height: number,
  seed: number
) => {
  const placed: Box[] = [];
  const cols = Math.floor(width / CELL);
  const rows = Math.floor(height / LINE);
  return widths.map((w, i) => {
    const span = Math.ceil(w / CELL) + 1;
    let box: Box = { h: LINE, w: span * CELL, x: 0, y: 0 };
    for (let tries = 0; tries < 300; tries += 1) {
      const col =
        2 + Math.floor(noise(seed + i * 31 + tries * 7) * (cols - span - 4));
      const row =
        1 + Math.floor(noise(seed + i * 17 + tries * 13 + 5) * (rows - 4));
      box = { h: LINE, w: span * CELL, x: col * CELL, y: row * LINE };
      if (!placed.some((p) => overlaps(p, box))) {
        break;
      }
    }
    placed.push(box);
    return { x: box.x + CELL / 2, y: box.y };
  });
};

const useSize = (ref: RefObject<HTMLElement | null>) => {
  const [size, setSize] = useState({ height: 0, width: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) {
      return;
    }
    const observer = new ResizeObserver(([entry]) => {
      const { height, width } = entry.contentRect;
      setSize({ height: Math.round(height), width: Math.round(width) });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return size;
};

/** A line of the page that rises into view once the sheet has formed. */
function Rise({
  as: Tag = "span",
  children,
  className,
  n,
}: {
  as?: "h3" | "p" | "span";
  children: React.ReactNode;
  className: string;
  n: number;
}) {
  return (
    <Tag className={`${className} process-sequence__rise`}>
      <span style={vars({ "--n": n })}>{children}</span>
    </Tag>
  );
}

/**
 * The finished page. The same markup is laid out twice: hidden, to measure
 * where each word belongs, and on the sheet, where the body's own words are
 * kept invisible so the travelling words land exactly on them.
 */
function Sheet({ width }: { width: number }) {
  return (
    <div className="process-sequence__sheet" style={{ width: px(width) }}>
      <div className="process-sequence__masthead">
        <Rise className="process-sequence__kicker" n={0}>
          Your workspace
        </Rise>
        <Rise className="process-sequence__kicker" n={1}>
          {TODAY}
        </Rise>
      </div>
      <Rise as="h3" className="process-sequence__headline" n={2}>
        From search results to a manuscript you can trace
      </Rise>
      <dl className="process-sequence__stats">
        {STATS.map(([value, label], i) => (
          <div className="process-sequence__stat" key={label}>
            <Rise className="process-sequence__value" n={3 + i}>
              {value}
            </Rise>
            <Rise className="process-sequence__label" n={4 + i}>
              {label}
            </Rise>
          </div>
        ))}
      </dl>
      <p className="process-sequence__body" data-para>
        {PARAGRAPH.map((w, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: words repeat; their place is who they are.
          <span key={i}>
            <span className="process-sequence__probe" data-i={i}>
              {w.text}
            </span>{" "}
          </span>
        ))}
      </p>
    </div>
  );
}

/**
 * The sign-in animation. Words are collected onto a blueprint grid, each
 * rising letter by letter into view. Some are struck out and some
 * highlighted. The rest come together as a paragraph, which is scanned and
 * checked, and then a page forms around it: collect, edit, assemble, ship.
 */
export function ProcessSequence({ className, step }: ProcessSequenceProps) {
  const figure = useRef<HTMLElement>(null);
  const measure = useRef<HTMLDivElement>(null);
  const size = useSize(figure);
  const reduced = useReducedMotion();
  const held = step !== undefined || reduced === true;
  const at = held ? HOLD[Math.min(step ?? 3, 3)] : 0;
  const [metrics, setMetrics] = useState<Metrics | null>(null);

  const pageWidth =
    Math.max(24, Math.min(PAGE_CELLS, Math.floor(size.width / CELL) - 4)) *
    CELL;

  // Measure the page in its own fonts, once they have loaded.
  useLayoutEffect(() => {
    const root = measure.current;
    if (!root || size.width === 0) {
      return;
    }
    let live = true;
    const read = () => {
      const sheet = root.querySelector<HTMLElement>(".process-sequence__sheet");
      const para = root.querySelector<HTMLElement>("[data-para]");
      if (!(live && sheet && para)) {
        return;
      }
      const origin = sheet.getBoundingClientRect();
      const words = [...root.querySelectorAll<HTMLElement>("[data-i]")];
      const box = para.getBoundingClientRect();
      setMetrics({
        pageHeight: Math.ceil(sheet.offsetHeight / CELL) * CELL,
        pageWidth,
        para: {
          h: box.height,
          w: box.width,
          x: box.left - origin.left,
          y: box.top - origin.top,
        },
        places: words.slice(0, PARAGRAPH.length).map((w) => {
          const r = w.getBoundingClientRect();
          return { x: r.left - origin.left, y: r.top - origin.top };
        }),
        widths: words.map((w) => w.offsetWidth),
      });
    };
    read();
    // A word measured in the fallback font is narrower than the real one, so
    // the paragraph would overlap. Load each face the page uses, then measure
    // again; and again whenever any font finishes loading later.
    const { fonts } = document;
    const faces = [
      ...root.querySelectorAll<HTMLElement>(
        ".process-sequence__body, .process-sequence__headline, .process-sequence__value, .process-sequence__kicker"
      ),
    ].map((el) => {
      const style = getComputedStyle(el);
      return `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    });
    Promise.all(faces.map((face) => fonts?.load(face)))
      .catch(() => undefined)
      .then(read);
    fonts?.addEventListener("loadingdone", read);
    // Anything else that moves the measured page — its stylesheet arriving
    // after the script, a late font swap — changes the size of the sheet or
    // of a word, so watch those too and measure again.
    const watcher = new ResizeObserver(() => read());
    for (const el of root.querySelectorAll(
      ".process-sequence__sheet, [data-i]"
    )) {
      watcher.observe(el);
    }
    return () => {
      live = false;
      fonts?.removeEventListener("loadingdone", read);
      watcher.disconnect();
    };
  }, [pageWidth, size.width]);

  const layout = useMemo(() => {
    if (!metrics || size.width === 0) {
      return null;
    }
    const cols = Math.floor(size.width / CELL);
    const rows = Math.floor(size.height / CELL);
    const pageCols = metrics.pageWidth / CELL;
    const pageRows = metrics.pageHeight / CELL;
    const page = {
      x: Math.floor((cols - pageCols) / 2) * CELL,
      y: Math.max(1, Math.floor((rows - pageRows) / 2)) * CELL,
    };
    const spots = scatter(metrics.widths, size.width, size.height, 0);
    return { page, spots };
  }, [metrics, size]);

  // The order the words arrive in, shuffled.
  const arrival = useMemo(() => {
    const order = SOURCES.map((_, i) => i);
    order.sort((a, b) => noise(7 + a) - noise(7 + b));
    const when: number[] = [];
    for (const [k, i] of order.entries()) {
      when[i] = T.in + k * T.inEach;
    }
    return when;
  }, []);

  // A held step shows that moment: every delay is moved back by it.
  const time = (n: number) => s(n - at);

  const stage = useRef<HTMLDivElement>(null);
  useScramble(stage, held ? at : null, Boolean(layout && metrics));

  const renderWord = (w: Source, i: number) => {
    if (!(layout && metrics)) {
      return null;
    }
    const edit = T.edit + Math.max(0, EDITS.indexOf(i)) * T.editEach;
    const spot = layout.spots[i];
    const place = metrics.places[i] ?? { x: 0, y: 0 };
    // Only a struck-out word leaves; the rest stay on the page.
    const out = w.kind === "cut" ? edit + 0.55 : null;
    return (
      <span
        className="process-sequence__word"
        data-kind={w.kind}
        // biome-ignore lint/suspicious/noArrayIndexKey: words repeat; their place is who they are.
        key={i}
        style={vars({
          "--edit": time(edit),
          "--ink": time(w.kind === "mark" ? edit + 0.15 : T.ship + 0.2),
          "--move": time(T.move + i * T.moveEach),
          "--px": px(place.x + layout.page.x),
          "--py": px(place.y + layout.page.y),
          "--sx": px(spot.x),
          "--sy": px(spot.y),
        })}
      >
        {w.kind === "mark" ? <span className="process-sequence__mark" /> : null}
        <span className="process-sequence__glyphs">
          {[...w.text].map((ch, j) => (
            <span
              className="process-sequence__letter"
              data-in={arrival[i]}
              data-out={out ?? undefined}
              data-settle={arrival[i] + SCRAMBLE.lead + j * SCRAMBLE.each}
              // biome-ignore lint/suspicious/noArrayIndexKey: letters repeat; their place is who they are.
              key={j}
              style={vars({
                "--in": time(arrival[i]),
                ...(out === null ? {} : { "--gone": time(out + SCRAMBLE.out) }),
              })}
            >
              {ch}
            </span>
          ))}
        </span>
        {w.kind === "cut" ? <span className="process-sequence__slash" /> : null}
      </span>
    );
  };

  const para = metrics?.para;
  const below = metrics && para ? metrics.pageHeight - para.y - para.h : 0;

  return (
    <figure
      className={["process-sequence", className].filter(Boolean).join(" ")}
      data-held={held ? "" : undefined}
      ref={figure}
      style={vars({ "--cell": `${CELL}px` })}
    >
      <figcaption className="process-sequence__caption">
        Words are collected, edited, assembled into a paragraph, checked, and
        shipped as a finished page.
      </figcaption>

      <div aria-hidden className="process-sequence__measure" ref={measure}>
        <Sheet width={pageWidth} />
        {CUTS.map((w, i) => (
          <span
            className="process-sequence__probe"
            data-i={PARAGRAPH.length + i}
            key={w.text}
          >
            {w.text}
          </span>
        ))}
      </div>

      {layout && metrics && para ? (
        <div aria-hidden className="process-sequence__stage" ref={stage}>
          <div
            className="process-sequence__paper"
            style={vars({
              "--from": `inset(${px(para.y)} ${px(para.x)} ${px(below)} ${px(
                para.x
              )})`,
              "--ship": time(T.ship),
              height: px(metrics.pageHeight),
              left: px(layout.page.x),
              top: px(layout.page.y),
              width: px(metrics.pageWidth),
            })}
          >
            <Sheet width={metrics.pageWidth} />
          </div>
          <div
            className="process-sequence__scan"
            style={vars({
              "--h": px(para.h),
              "--scan": time(T.scan),
              height: px(para.h),
              left: px(layout.page.x + para.x),
              top: px(layout.page.y + para.y),
              width: px(para.w),
            })}
          />
          {SOURCES.map(renderWord)}
          <svg
            aria-hidden
            className="process-sequence__check"
            style={vars({
              "--check": time(T.check),
              left: px(layout.page.x + metrics.pageWidth - CELL * 2.5),
              top: px(layout.page.y + para.y),
            })}
            viewBox="0 0 28 28"
          >
            <circle cx="14" cy="14" r="13" />
            <path d="M8 14.5l4 4 8-9" pathLength={1} />
          </svg>
          <div
            className="process-sequence__status"
            style={vars({
              "--done": time(STATUS.at(-1)?.[0] ?? T.ship),
            })}
          >
            <span className="process-sequence__thinking">
              <span />
              <span />
              <span />
            </span>
            <span className="process-sequence__says">
              {STATUS.map(([from, to, words]) => (
                <span
                  key={words}
                  style={vars({
                    "--from": time(from),
                    "--len": s(to - from),
                  })}
                >
                  {words}
                </span>
              ))}
            </span>
          </div>
        </div>
      ) : null}
    </figure>
  );
}
