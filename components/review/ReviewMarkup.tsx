import type { CSSProperties, MouseEvent } from "react";
import { PIN_KINDS, type PinKind } from "../../config/pinKinds";
import type { ReviewMark } from "../../config/review";
import { DEFAULT_PIN_COLORS, inkOn, isHexColor } from "../../config/theme";
import "./reviewMarkup.css";

/**
 * Markup over a review screenshot, drawn the same way in the admin editor and
 * on the page the client reads.
 *
 * One SVG in the image's own coordinates (its pixel width and height), laid
 * over the picture and stretched with it, so a box drawn around a button stays
 * around that button at any size. Everything is in the site's accent color —
 * see reviewAccentStyle — so a review reads as coming from this studio rather
 * than from a generic annotation tool.
 */

/**
 * The CSS variables every review surface reads its colors from.
 *
 * Set on the review's root element from the site settings, rather than relying
 * on the global --accent, which the admin chrome and the board both redefine.
 * Each kind of note gets its fill from the settings and its ink — the number
 * and the ring — in black or white, whichever reads on that fill.
 */
export const reviewAccentStyle = (theme: {
  accent: string;
  pinColors?: Partial<Record<PinKind, string>>;
}): CSSProperties => {
  const color = isHexColor(theme.accent) ? theme.accent : "#7c7f01";
  const style: Record<string, string> = {
    "--review-accent": color,
    "--review-on-accent": inkOn(color),
  };
  for (const kind of PIN_KINDS) {
    const given = theme.pinColors?.[kind];
    const fill = isHexColor(given) ? given : DEFAULT_PIN_COLORS[kind];
    style[`--review-pin-${kind}`] = fill;
    style[`--review-pin-${kind}-ink`] = inkOn(fill);
  }
  return style as CSSProperties;
};

/** The class a pin of this kind wears, on either surface. */
export const reviewPinClass = (kind: PinKind): string =>
  `review-pin review-pin--${kind}`;

const rectOf = ([a, b]: [number, number][], width: number, height: number) => {
  const [x1, y1] = a ?? [0, 0];
  const [x2, y2] = b ?? [0, 0];
  return {
    height: Math.abs(y2 - y1) * height,
    width: Math.abs(x2 - x1) * width,
    x: Math.min(x1, x2) * width,
    y: Math.min(y1, y2) * height,
  };
};

/** One mark, drawn in the picture's own pixels. */
export function Shape({
  height,
  mark,
  stroke,
  width,
}: {
  height: number;
  mark: ReviewMark;
  stroke: number;
  width: number;
}) {
  const pts = mark.points.map(([x, y]) => [x * width, y * height] as const);
  if (mark.kind === "box") {
    return (
      <rect
        {...rectOf(mark.points, width, height)}
        className="review-markup__box"
        rx={stroke * 1.5}
        strokeWidth={stroke}
      />
    );
  }
  if (mark.kind === "highlight") {
    return (
      <rect
        {...rectOf(mark.points, width, height)}
        className="review-markup__highlight"
        rx={stroke}
      />
    );
  }
  if (mark.kind === "arrow") {
    const [from, to] = pts;
    return (
      <line
        className="review-markup__arrow"
        markerEnd="url(#review-arrowhead)"
        strokeWidth={stroke}
        x1={from?.[0]}
        x2={to?.[0]}
        y1={from?.[1]}
        y2={to?.[1]}
      />
    );
  }
  return (
    <polyline
      className="review-markup__pen"
      points={pts.map(([x, y]) => `${x},${y}`).join(" ")}
      strokeWidth={stroke}
    />
  );
}

/**
 * The mark a pointer event landed on, if any. A drawing tool captures the
 * pointer on press, so the mark never gets the click itself; the editors ask
 * this instead, and a press without a drag selects the mark.
 */
export const markIdAt = (target: EventTarget | null): string | null =>
  target instanceof Element
    ? (target.closest("[data-mark-id]")?.getAttribute("data-mark-id") ?? null)
    : null;

/**
 * A mark's line width, proportional to the picture, so a stroke reads the same
 * on a phone capture and a desktop one.
 */
export const markStroke = (width: number): number =>
  Math.max(2, width * 0.0035);

export function ReviewMarks({
  draft,
  height,
  marks,
  onSelect,
  selected,
  width,
}: {
  /** A mark being drawn, shown but not yet saved. */
  draft?: ReviewMark | null;
  height: number;
  marks: ReviewMark[];
  /**
   * When given, marks can be clicked (the editor's eraser). Each gets a wide
   * invisible hit area, so a thin pen line is as easy to hit as a box.
   */
  onSelect?: (id: string) => void;
  selected?: string | null;
  width: number;
}) {
  if (marks.length === 0 && !draft) {
    return null;
  }
  const stroke = markStroke(width);
  const shown = draft ? [...marks, draft] : marks;
  return (
    <svg
      aria-hidden
      className={`review-markup ${onSelect ? "review-markup--editable" : ""}`}
      preserveAspectRatio="none"
      style={{ "--review-hit": `${stroke * 8}px` } as CSSProperties}
      viewBox={`0 0 ${width} ${height}`}
    >
      <defs>
        <marker
          id="review-arrowhead"
          markerHeight="4"
          markerWidth="4"
          orient="auto-start-reverse"
          refX="2.5"
          refY="2"
        >
          <path className="review-markup__head" d="M0,0 L4,2 L0,4 Z" />
        </marker>
      </defs>
      {shown.map((mark) => (
        // biome-ignore lint/a11y/noStaticElementInteractions: SVG markup; deletion is also available from the toolbar
        <g
          className={`review-markup__mark ${selected === mark.id ? "review-markup__mark--selected" : ""}`}
          data-mark-id={mark.id}
          key={mark.id}
          onClick={
            onSelect
              ? (e: MouseEvent) => {
                  e.stopPropagation();
                  onSelect(mark.id);
                }
              : undefined
          }
          onKeyDown={undefined}
        >
          {onSelect ? (
            <g className="review-markup__hit">
              <Shape
                height={height}
                mark={mark}
                stroke={stroke}
                width={width}
              />
            </g>
          ) : null}
          <Shape height={height} mark={mark} stroke={stroke} width={width} />
        </g>
      ))}
    </svg>
  );
}
