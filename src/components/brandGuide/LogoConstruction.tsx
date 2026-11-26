import { useEffect, useState } from "react";
import type { LogoEntry } from "../../../config/brandKit";
import { inkOn } from "./guideModel";
import { useLogoTone } from "./logoTone";

/**
 * The logo's construction, drawn the way brand books draw it: the mark on a
 * grid of x-units (x is an eighth of its height), the clear space round it
 * as a tinted zone, and rules along the edges giving each length in x — the
 * mark's height and width, the clear space on each side, and the whole.
 *
 * Every number comes from the artwork and the kit: the mark's own
 * proportions, measured from the file, and the clear space the kit sets
 * (a share of the mark's width), so the drawing is the rule, not a picture
 * of one.
 */

/** The mark's height in x. */
const HEIGHT_X = 8;
/** Room round the drawing for the rules and their labels, in x. */
const RULE_GAP = 1.4;
const RULE = 0.28;

/** A length in x, as a label: whole where it is, else to the half. */
const inX = (n: number) => {
  const half = Math.round(n * 2) / 2;
  return `${Number.isInteger(half) ? half : half.toFixed(1)}X`;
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

/** A rule along one edge, with its length in x at the middle. */
function Rule({
  along,
  at,
  from,
  length,
  side,
  type,
}: {
  along: "x" | "y";
  at: number;
  from: number;
  length: number;
  side: "after" | "before";
  /** The label's size, in the drawing's units. */
  type: number;
}) {
  const label = inX(length);
  if (along === "x") {
    const textY = side === "before" ? at - type * 0.5 : at + RULE + type * 1.2;
    return (
      <g>
        <rect
          className="guide-construct__rule"
          height={RULE}
          width={length}
          x={from}
          y={at}
        />
        <text
          className="guide-construct__label"
          fontSize={type}
          textAnchor="middle"
          x={from + length / 2}
          y={textY}
        >
          {label}
        </text>
      </g>
    );
  }
  const textX = side === "before" ? at - type * 0.5 : at + RULE + type * 0.5;
  return (
    <g>
      <rect
        className="guide-construct__rule"
        height={length}
        width={RULE}
        x={at}
        y={from}
      />
      <text
        className="guide-construct__label"
        dominantBaseline="middle"
        fontSize={type}
        textAnchor={side === "before" ? "end" : "start"}
        x={textX}
        y={from + length / 2}
      >
        {label}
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
  const type = Math.max(1.1, zone.w / 42);
  const pad = RULE_GAP + type * 3.2;
  const ox = pad;
  const oy = pad;
  const mark = { x: ox + clear, y: oy + clear };
  const width = zone.w + pad * 2;
  const height = zone.h + pad * 2;
  // Grid lines every x across the zone, lined up on the mark's corner.
  const startX = mark.x - Math.floor(clear);
  const startY = mark.y - Math.floor(clear);
  const lines = [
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
  const top = oy - RULE_GAP;
  const bottom = oy + zone.h + RULE_GAP - RULE;
  const left = ox - RULE_GAP;
  const right = ox + zone.w + RULE_GAP - RULE;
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
        <rect
          className="guide-construct__zone"
          height={zone.h}
          width={zone.w}
          x={ox}
          y={oy}
        />
        <g className="guide-construct__grid">{lines}</g>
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
        {clear > 0 ? (
          <>
            <Rule
              along="x"
              at={top}
              from={ox}
              length={clear}
              side="before"
              type={type}
            />
            <Rule
              along="x"
              at={top}
              from={mark.x + w}
              length={clear}
              side="before"
              type={type}
            />
            <Rule
              along="y"
              at={right}
              from={oy}
              length={clear}
              side="after"
              type={type}
            />
          </>
        ) : null}
        <Rule
          along="x"
          at={top}
          from={mark.x}
          length={w}
          side="before"
          type={type}
        />
        <Rule
          along="y"
          at={left}
          from={mark.y}
          length={h}
          side="before"
          type={type}
        />
        <Rule
          along="x"
          at={bottom}
          from={ox}
          length={zone.w}
          side="after"
          type={type}
        />
      </svg>
      <figcaption className="guide-construct__caption">
        {clear > 0
          ? `Keep ${inX(clear)} clear on every side: ${Math.round(logo.clearSpace * 100)}% of the mark's width. x is an eighth of the mark's height.`
          : "No clear space set for this mark yet. Set it in the kit, under Logos."}
      </figcaption>
    </figure>
  );
}
