import { useEffect, useState } from "react";
import type { LogoEntry } from "../../../config/brandKit";
import { inkOn } from "./guideModel";
import { useLogoTone } from "./logoTone";

/**
 * The logo's construction, drawn the way brand books draw it: the mark on a
 * faint grid of x-units (x is an eighth of its height), the clear space round
 * it as a tinted band, and thin ticked measure lines giving each length in x
 * — the mark's own height and width in ink, the clear space in the accent.
 *
 * Every number comes from the artwork and the kit: the mark's proportions,
 * measured from the file, and the clear space the kit sets (a share of the
 * mark's width), so the drawing is the rule, not a picture of one.
 */

/** The mark's height in x. */
const HEIGHT_X = 8;
/** Distance from the artwork edge to its measure line, in x. */
const GAP = 1.3;
/** Half-length of a measure line's end serif, in x. */
const TICK = 0.42;

/** A length in x, as a label: whole where it is, else to the half. */
const inX = (n: number) => {
  const half = Math.round(n * 2) / 2;
  return `${Number.isInteger(half) ? half : half.toFixed(1)}x`;
};

/** The file's proportions, once it has loaded. */
const useAspect = (url: string): number | null => {
  const [aspect, setAspect] = useState<number | null>(null);
  useEffect(() => {
    const img = new Image();
    img.onload = () =>
      setAspect(
        img.naturalHeight > 0 ? img.naturalWidth / img.naturalHeight : null
      );
    img.src = url;
  }, [url]);
  return aspect;
};

/** A measure line with end serifs and its length in x set just outside it. */
function Dimension({
  accent,
  along,
  at,
  from,
  length,
  place,
  type,
}: {
  accent?: boolean;
  along: "x" | "y";
  at: number;
  from: number;
  length: number;
  /** Which side of the line the label sits on. */
  place: "above" | "below" | "left" | "right";
  /** The label's size, in the drawing's units. */
  type: number;
}) {
  const line = accent
    ? "guide-construct__dim guide-construct__dim--acc"
    : "guide-construct__dim";
  const label = accent
    ? "guide-construct__label guide-construct__label--acc"
    : "guide-construct__label";
  const text = inX(length);
  if (along === "x") {
    const textY =
      place === "below" ? at + TICK + type * 1.15 : at - TICK - type * 0.55;
    return (
      <g>
        <line className={line} x1={from} x2={from + length} y1={at} y2={at} />
        <line
          className={line}
          x1={from}
          x2={from}
          y1={at - TICK}
          y2={at + TICK}
        />
        <line
          className={line}
          x1={from + length}
          x2={from + length}
          y1={at - TICK}
          y2={at + TICK}
        />
        <text
          className={label}
          fontSize={type}
          textAnchor="middle"
          x={from + length / 2}
          y={textY}
        >
          {text}
        </text>
      </g>
    );
  }
  const textX =
    place === "left" ? at - TICK - type * 0.4 : at + TICK + type * 0.4;
  return (
    <g>
      <line className={line} x1={at} x2={at} y1={from} y2={from + length} />
      <line
        className={line}
        x1={at - TICK}
        x2={at + TICK}
        y1={from}
        y2={from}
      />
      <line
        className={line}
        x1={at - TICK}
        x2={at + TICK}
        y1={from + length}
        y2={from + length}
      />
      <text
        className={label}
        dominantBaseline="middle"
        fontSize={type}
        textAnchor={place === "left" ? "end" : "start"}
        x={textX}
        y={from + length / 2}
      >
        {text}
      </text>
    </g>
  );
}

export function LogoConstruction({
  grounds,
  logo,
}: {
  grounds: { dark: string; light: string };
  logo: LogoEntry;
}) {
  const aspect = useAspect(logo.url);
  // On the ground its own ink was made for, like the tiles below it.
  const tone = useLogoTone(logo.label, logo.url);
  if (!aspect) {
    return null;
  }
  const ground = tone === "light" ? grounds.dark : grounds.light;
  const ink = inkOn(ground) === "dark" ? "#111111" : "#ffffff";
  const w = HEIGHT_X * aspect;
  const h = HEIGHT_X;
  // The kit writes clear space as a share of the mark's width.
  const clear = Math.max(0, logo.clearSpace) * w;
  const zone = { h: h + clear * 2, w: w + clear * 2 };
  // Labels read at the same size however big the drawing is.
  const type = Math.max(1, zone.w / 52);
  const pad = GAP + TICK + type * 2.4;
  const ox = pad;
  const oy = pad;
  const mark = { x: ox + clear, y: oy + clear };
  const width = zone.w + pad * 2;
  const height = zone.h + pad * 2;
  // Faint grid lines every x across the zone, lined up on the mark's corner.
  const startX = mark.x - Math.floor(clear);
  const startY = mark.y - Math.floor(clear);
  const grid = [
    ...Array.from({ length: Math.floor(zone.w) + 2 }, (_, i) => startX + i)
      .filter((x) => x >= ox && x <= ox + zone.w)
      .map((x) => (
        <line key={`c${x}`} x1={x} x2={x} y1={oy} y2={oy + zone.h} />
      )),
    ...Array.from({ length: Math.floor(zone.h) + 2 }, (_, i) => startY + i)
      .filter((y) => y >= oy && y <= oy + zone.h)
      .map((y) => (
        <line key={`r${y}`} x1={ox} x2={ox + zone.w} y1={y} y2={y} />
      )),
  ];
  const cx = mark.x + w / 2;
  const cy = mark.y + h / 2;
  // The tinted band is the zone with the mark punched out (even-odd fill).
  const band = `M${ox},${oy} h${zone.w} v${zone.h} h${-zone.w} Z M${mark.x},${mark.y} h${w} v${h} h${-w} Z`;
  return (
    <figure
      className="guide-construct"
      style={{ background: ground, color: ink }}
    >
      <svg
        aria-label={`${logo.label || "Logo"}: construction and clear space`}
        className="guide-construct__art"
        role="img"
        viewBox={`0 0 ${width} ${height}`}
      >
        <path className="guide-construct__band" d={band} fillRule="evenodd" />
        <g className="guide-construct__grid">{grid}</g>
        <rect
          className="guide-construct__zone"
          height={zone.h}
          width={zone.w}
          x={ox}
          y={oy}
        />
        <rect
          className="guide-construct__mark"
          height={h}
          width={w}
          x={mark.x}
          y={mark.y}
        />
        <image
          height={h}
          href={logo.url}
          preserveAspectRatio="xMidYMid meet"
          width={w}
          x={mark.x}
          y={mark.y}
        />
        <Dimension
          along="x"
          at={mark.y + h + GAP}
          from={mark.x}
          length={w}
          place="below"
          type={type}
        />
        <Dimension
          along="y"
          at={mark.x - GAP}
          from={mark.y}
          length={h}
          place="left"
          type={type}
        />
        {clear > 0 ? (
          <>
            <Dimension
              accent
              along="y"
              at={cx}
              from={oy}
              length={clear}
              place="right"
              type={type}
            />
            <Dimension
              accent
              along="x"
              at={cy}
              from={mark.x + w}
              length={clear}
              place="above"
              type={type}
            />
          </>
        ) : null}
      </svg>
      <figcaption className="guide-construct__caption">
        {clear > 0
          ? `Give the mark ${inX(clear)} of clear space on every side — ${Math.round(logo.clearSpace * 100)}% of its width. One x is an eighth of the mark's height.`
          : "No clear space set for this mark yet. Set it in the kit, under Logos."}
      </figcaption>
    </figure>
  );
}
