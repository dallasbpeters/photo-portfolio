import type { Piece } from "./manuscriptScene";

/**
 * The loose papers of the folder story, each drawn round its own centre:
 * typed pages set like a journal draft, a page with a chart, a page with a
 * table, a ruled index card, a torn notebook scrap and sticky notes. Typed
 * text is thin rules in paragraphs; handwriting is a wavy stroke.
 */

/** A typed line's thickness, and the step from one line to the next. */
const TYPE = 2.2;
const LEADING = 6.5;

/** A word-ish rhythm, so typed lines end at different places. */
const RAG = [0.96, 0.9, 1, 0.93, 0.98, 0.88, 0.95, 1, 0.91];

/** A paragraph of typed lines; the last line is short. */
export function Paragraph({
  first = 0,
  indent = 0,
  lines,
  seed = 0,
  w,
  x,
  y,
}: {
  /** Index of the first line, so a highlight or a cut can find its line. */
  first?: number;
  indent?: number;
  lines: number;
  seed?: number;
  w: number;
  x: number;
  y: number;
}) {
  const rows = Array.from({ length: lines }, (_, i) => i);
  return (
    <>
      {rows.map((i) => {
        const last = i === lines - 1;
        const lead = i === 0 ? indent : 0;
        const width =
          (w - lead) * (last ? 0.48 : (RAG[(i + seed) % RAG.length] ?? 1));
        return (
          <rect
            className="manuscript-folder__type"
            data-line={first + i}
            height={TYPE}
            key={i}
            rx={TYPE / 2}
            width={width}
            x={x + lead}
            y={y + i * LEADING}
          />
        );
      })}
    </>
  );
}

/** A heading: one or two heavier lines. */
function Heading({
  w,
  x,
  y,
  two = true,
}: {
  two?: boolean;
  w: number;
  x: number;
  y: number;
}) {
  return (
    <>
      <rect
        className="manuscript-folder__heading"
        height={4.5}
        rx={1}
        width={w * 0.86}
        x={x}
        y={y}
      />
      {two ? (
        <rect
          className="manuscript-folder__heading"
          height={4.5}
          rx={1}
          width={w * 0.52}
          x={x}
          y={y + 8}
        />
      ) : null}
    </>
  );
}

/** Handwriting: a wavy stroke broken into words. */
function Scrawl({
  seed = 0,
  w,
  x,
  y,
}: {
  seed?: number;
  w: number;
  x: number;
  y: number;
}) {
  let d = "";
  let at = 0;
  let word = 0;
  while (at < w) {
    const len = Math.min(w - at, 12 + ((seed + word * 7) % 4) * 6);
    for (let k = 0; k <= len; k += 2.5) {
      const dy = Math.sin((at + k) * 0.9 + seed) * 1.6;
      d += `${k === 0 ? "M" : "L"}${(x + at + k).toFixed(1)} ${(y + dy).toFixed(1)} `;
    }
    at += len + 5;
    word += 1;
  }
  return <path className="manuscript-folder__ink" d={d} />;
}

/** The page outline with its top-right corner folded down. */
const sheetPoints = (w: number, h: number, ear: number) =>
  [
    [-w / 2, -h / 2],
    [w / 2 - ear, -h / 2],
    [w / 2, -h / 2 + ear],
    [w / 2, h / 2],
    [-w / 2, h / 2],
  ]
    .map(([a, b]) => `${a},${b}`)
    .join(" ");

/** The paper's shadow on whatever is under it. */
function Shadow({ h, w }: { h: number; w: number }) {
  return (
    <rect
      className="manuscript-folder__shadow"
      height={h}
      rx={2}
      width={w}
      x={-w / 2 + 2}
      y={-h / 2 + 3}
    />
  );
}

function Sheet({ ear = 0, h, w }: { ear?: number; h: number; w: number }) {
  return (
    <>
      <Shadow h={h} w={w} />
      <polygon
        className="manuscript-folder__paper"
        points={sheetPoints(w, h, ear)}
      />
      {ear > 0 ? (
        <polygon
          className="manuscript-folder__ear"
          points={`${w / 2 - ear},${-h / 2} ${w / 2 - ear},${-h / 2 + ear} ${w / 2},${-h / 2 + ear}`}
        />
      ) : null}
    </>
  );
}

/** The running head and folio that make a sheet read as a page of a draft. */
function PageFurniture({ h, n, w }: { h: number; n: number; w: number }) {
  const left = -w / 2 + 16;
  return (
    <>
      <rect
        className="manuscript-folder__faint"
        height={1.6}
        width={42}
        x={left}
        y={-h / 2 + 11}
      />
      <text
        className="manuscript-folder__folio"
        textAnchor="middle"
        x={0}
        y={h / 2 - 9}
      >
        {n}
      </text>
    </>
  );
}

function DraftPage({ piece }: { piece: Piece }) {
  const { h, w } = piece;
  const x = -w / 2 + 16;
  const inner = w - 32;
  const top = -h / 2;
  return (
    <>
      <Sheet ear={14} h={h} w={w} />
      <PageFurniture h={h} n={piece.folio ?? 1} w={w} />
      <Heading w={inner} x={x} y={top + 22} />
      {piece.accent === "mark" ? (
        <rect
          className="manuscript-folder__mark"
          height={6}
          width={inner * 0.62}
          x={x - 1}
          y={top + 46 + LEADING * 2 - 2}
        />
      ) : null}
      <Paragraph lines={6} w={inner} x={x} y={top + 46} />
      <Paragraph
        indent={10}
        lines={7}
        seed={3}
        w={inner}
        x={x}
        y={top + 46 + LEADING * 6 + 6}
      />
      <Paragraph
        indent={10}
        lines={5}
        seed={5}
        w={inner}
        x={x}
        y={top + 46 + LEADING * 13 + 12}
      />
    </>
  );
}

const BARS = [0.45, 0.7, 0.55, 0.9, 0.65, 0.8];

function FigurePage({ piece }: { piece: Piece }) {
  const { h, w } = piece;
  const x = -w / 2 + 16;
  const inner = w - 32;
  const top = -h / 2;
  const chartY = top + 62;
  const chartH = 56;
  const barW = inner / (BARS.length * 1.6);
  return (
    <>
      <Sheet ear={14} h={h} w={w} />
      <PageFurniture h={h} n={piece.folio ?? 2} w={w} />
      <Paragraph lines={4} seed={2} w={inner} x={x} y={top + 24} />
      <rect
        className="manuscript-folder__figure"
        height={chartH}
        width={inner}
        x={x}
        y={chartY}
      />
      {BARS.map((b, i) => (
        <rect
          className={
            i === 3
              ? "manuscript-folder__bar manuscript-folder__bar--key"
              : "manuscript-folder__bar"
          }
          height={(chartH - 12) * b}
          key={b}
          width={barW}
          x={x + 8 + i * barW * 1.55}
          y={chartY + chartH - 6 - (chartH - 12) * b}
        />
      ))}
      <rect
        className="manuscript-folder__faint"
        height={1.8}
        width={inner * 0.7}
        x={x}
        y={chartY + chartH + 6}
      />
      <Paragraph
        indent={10}
        lines={6}
        seed={4}
        w={inner}
        x={x}
        y={chartY + chartH + 18}
      />
    </>
  );
}

function TablePage({ piece }: { piece: Piece }) {
  const { h, w } = piece;
  const x = -w / 2 + 16;
  const inner = w - 32;
  const top = -h / 2;
  const rowsY = top + 58;
  const rowH = 10;
  const rows = Array.from({ length: 8 }, (_, i) => i);
  const cols = [0, 0.42, 0.64, 0.84];
  return (
    <>
      <Sheet ear={14} h={h} w={w} />
      <PageFurniture h={h} n={piece.folio ?? 3} w={w} />
      <Heading two={false} w={inner} x={x} y={top + 22} />
      <Paragraph lines={2} seed={6} w={inner} x={x} y={top + 34} />
      <rect
        className="manuscript-folder__rule-ink"
        height={1.4}
        width={inner}
        x={x}
        y={rowsY - 3}
      />
      {rows.map((r) =>
        cols.map((c, ci) => (
          <rect
            className={
              r === 0 ? "manuscript-folder__heading" : "manuscript-folder__type"
            }
            height={r === 0 ? 2.6 : TYPE}
            key={`${r}-${c}`}
            rx={1}
            width={
              inner *
              (ci === 0 ? 0.32 : 0.12) *
              (r === 0 ? 1 : (RAG[(r + ci) % RAG.length] ?? 1))
            }
            x={x + inner * c}
            y={rowsY + 2 + r * rowH}
          />
        ))
      )}
      <rect
        className="manuscript-folder__faint"
        height={0.8}
        width={inner}
        x={x}
        y={rowsY + rowH - 2}
      />
      <rect
        className="manuscript-folder__rule-ink"
        height={1.4}
        width={inner}
        x={x}
        y={rowsY + rows.length * rowH}
      />
      <Paragraph
        indent={10}
        lines={5}
        seed={1}
        w={inner}
        x={x}
        y={rowsY + rows.length * rowH + 12}
      />
    </>
  );
}

/** A ruled index card: a red line at the top, blue rules, handwriting. */
function Card({ piece }: { piece: Piece }) {
  const { h, w } = piece;
  const top = -h / 2;
  const rules = Array.from({ length: Math.floor((h - 34) / 13) }, (_, i) => i);
  return (
    <>
      <Sheet h={h} w={w} />
      <rect
        className="manuscript-folder__margin"
        height={1.2}
        width={w}
        x={-w / 2}
        y={top + 22}
      />
      {rules.map((i) => (
        <rect
          className="manuscript-folder__ruled"
          height={0.8}
          key={i}
          width={w}
          x={-w / 2}
          y={top + 35 + i * 13}
        />
      ))}
      <Scrawl seed={1} w={w * 0.55} x={-w / 2 + 12} y={top + 15} />
      <Scrawl seed={4} w={w * 0.8} x={-w / 2 + 12} y={top + 31} />
      <Scrawl seed={7} w={w * 0.7} x={-w / 2 + 12} y={top + 44} />
      <Scrawl seed={2} w={w * 0.45} x={-w / 2 + 12} y={top + 57} />
      {piece.accent === "cut" ? (
        <path
          className="manuscript-folder__cut-stroke"
          d={`M${-w / 2 + 10} ${top + 45} L${-w / 2 + 10 + w * 0.72} ${top + 43}`}
        />
      ) : null}
    </>
  );
}

const TORN = [0, 5, 2, 7, 3, 6, 1, 5, 2, 4];

/** A notebook page torn off at the foot: punched holes, rules, a margin. */
function Scrap({ piece }: { piece: Piece }) {
  const { h, w } = piece;
  const top = -h / 2;
  const step = w / (TORN.length - 1);
  const torn = TORN.map(
    (dip, i) => `${-w / 2 + i * step},${h / 2 - dip}`
  ).reverse();
  const points = [`${-w / 2},${top}`, `${w / 2},${top}`, ...torn].join(" ");
  const rules = Array.from({ length: Math.floor((h - 16) / 11) }, (_, i) => i);
  return (
    <>
      <polygon
        className="manuscript-folder__shadow"
        points={points}
        transform="translate(2 3)"
      />
      <polygon className="manuscript-folder__paper" points={points} />
      {rules.map((i) => (
        <rect
          className="manuscript-folder__ruled"
          height={0.8}
          key={i}
          width={w}
          x={-w / 2}
          y={top + 14 + i * 11}
        />
      ))}
      <rect
        className="manuscript-folder__margin"
        height={h - 6}
        width={1}
        x={-w / 2 + 20}
        y={top}
      />
      {[0.22, 0.5, 0.78].map((k) => (
        <circle
          className="manuscript-folder__hole"
          cx={-w / 2 + 9}
          cy={top + h * k - 4}
          key={k}
          r={3}
        />
      ))}
      <Scrawl seed={3} w={w * 0.6} x={-w / 2 + 26} y={top + 22} />
      <Scrawl seed={6} w={w * 0.5} x={-w / 2 + 26} y={top + 33} />
      <Scrawl seed={9} w={w * 0.35} x={-w / 2 + 26} y={top + 44} />
    </>
  );
}

/** A sticky note: two lines of handwriting, a darker glued strip. */
function Note({ piece }: { piece: Piece }) {
  const { h, w } = piece;
  const top = -h / 2;
  return (
    <>
      <Shadow h={h} w={w} />
      <rect
        className="manuscript-folder__note"
        height={h}
        width={w}
        x={-w / 2}
        y={top}
      />
      <rect
        className="manuscript-folder__note-glue"
        height={12}
        width={w}
        x={-w / 2}
        y={top}
      />
      <Scrawl seed={piece.folio ?? 2} w={w * 0.7} x={-w / 2 + 9} y={top + 28} />
      <Scrawl
        seed={(piece.folio ?? 2) + 5}
        w={w * 0.5}
        x={-w / 2 + 9}
        y={top + 42}
      />
      {piece.accent === "mark" ? (
        <path
          className="manuscript-folder__ink"
          d={`M${-w / 2 + 9} ${top + 56} q 12 6 24 0 t 24 0`}
        />
      ) : null}
    </>
  );
}

/** One piece of paper, drawn round its own centre. */
export function Paper({ piece }: { piece: Piece }) {
  switch (piece.kind) {
    case "draft":
      return <DraftPage piece={piece} />;
    case "figure":
      return <FigurePage piece={piece} />;
    case "table":
      return <TablePage piece={piece} />;
    case "card":
      return <Card piece={piece} />;
    case "scrap":
      return <Scrap piece={piece} />;
    default:
      return <Note piece={piece} />;
  }
}
