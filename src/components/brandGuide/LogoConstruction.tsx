import { useEffect, useState } from "react";
import type { LogoEntry } from "../../../config/brandKit";
import { inkOn } from "./guideModel";
import { useLogoTone } from "./logoTone";

/**
 * The logo's construction, drawn the way brand books draw it: the mark on a
 * faint framing grid, the clear space round it shown as light blocks at the
 * corners and the middle of each side — one block, the clear space the kit
 * sets, repeated the whole way round. No numbers: the blocks are the rule.
 *
 * The clear space comes from the kit (a share of the mark's width), so the
 * drawing is the rule itself, not a picture of one.
 */

/** The mark's height in grid units. */
const HEIGHT = 8;
/** What a mark's width-to-height is when nothing else can be read. */
const DEFAULT_ASPECT = 2.5;
/** Reads a `viewBox="minX minY w h"`, so an SVG with no width/height still has a shape. */
const VIEW_BOX =
  /viewBox\s*=\s*["']\s*[\d.-]+\s+[\d.-]+\s+([\d.]+)\s+([\d.]+)/i;

/** The viewBox proportions of an SVG with no intrinsic size, or null. */
const aspectFromSvg = async (url: string): Promise<number | null> => {
  try {
    const text = await (await fetch(url)).text();
    const [, w, h] = VIEW_BOX.exec(text) ?? [];
    const width = Number(w);
    const height = Number(h);
    return width > 0 && height > 0 ? width / height : null;
  } catch {
    return null;
  }
};

/**
 * The file's proportions, once it has loaded. An SVG saved with only a
 * viewBox has no intrinsic width or height, so the browser reports zero;
 * its viewBox is read instead, and a wide default stands in if even that
 * is missing — the construction always has a shape to draw.
 */
const useAspect = (url: string): number | null => {
  const [aspect, setAspect] = useState<number | null>(null);
  useEffect(() => {
    let live = true;
    const settle = (value: number) => {
      if (live) {
        setAspect(value);
      }
    };
    const img = new Image();
    img.onload = () => {
      const measured =
        img.naturalHeight > 0 ? img.naturalWidth / img.naturalHeight : 0;
      if (measured > 0) {
        settle(measured);
        return;
      }
      aspectFromSvg(url).then((fromSvg) => settle(fromSvg ?? DEFAULT_ASPECT));
    };
    img.onerror = () =>
      aspectFromSvg(url).then((fromSvg) => settle(fromSvg ?? DEFAULT_ASPECT));
    img.src = url;
    return () => {
      live = false;
    };
  }, [url]);
  return aspect;
};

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
  const w = HEIGHT * aspect;
  const h = HEIGHT;
  // Clear space is measured off the mark's height (its cap height), the way
  // brand books do — a share of the width makes a wide wordmark demand an
  // absurd margin, while a share of the height stays sane for any shape.
  const c = Math.max(0, logo.clearSpace) * h;
  // A unit for the drawing's breathing room, even when no clear space is set.
  const u = c > 0 ? c : h * 0.2;
  // Grid lines run this far past the outer clear boundary, and the page has
  // this much quiet round the whole thing.
  const over = u * 0.55;
  const pad = c + over + u * 0.45;
  const bx = pad;
  const by = pad;
  const width = w + pad * 2;
  const height = h + pad * 2;

  // The framing grid: the box edges, its centre lines, and the clear
  // boundary — the lines a brand book rules the construction against.
  const xs =
    c > 0 ? [bx - c, bx, bx + w / 2, bx + w, bx + w + c] : [bx, bx + w];
  const ys =
    c > 0 ? [by - c, by, by + h / 2, by + h, by + h + c] : [by, by + h];
  const gx0 = bx - c - over;
  const gx1 = bx + w + c + over;
  const gy0 = by - c - over;
  const gy1 = by + h + c + over;

  // One clear-space block at each corner and the middle of each side.
  const blocks =
    c > 0
      ? [
          [bx - c, by - c],
          [bx + w / 2 - c / 2, by - c],
          [bx + w, by - c],
          [bx - c, by + h / 2 - c / 2],
          [bx + w, by + h / 2 - c / 2],
          [bx - c, by + h],
          [bx + w / 2 - c / 2, by + h],
          [bx + w, by + h],
        ]
      : [];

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
        <g className="guide-construct__grid">
          {xs.map((x) => (
            <line key={`c${x}`} x1={x} x2={x} y1={gy0} y2={gy1} />
          ))}
          {ys.map((y) => (
            <line key={`r${y}`} x1={gx0} x2={gx1} y1={y} y2={y} />
          ))}
        </g>
        {blocks.map(([x, y]) => (
          <rect
            className="guide-construct__clear"
            height={c}
            key={`${x},${y}`}
            width={c}
            x={x}
            y={y}
          />
        ))}
        <rect
          className="guide-construct__box"
          height={h}
          width={w}
          x={bx}
          y={by}
        />
        <image
          height={h}
          href={logo.url}
          preserveAspectRatio="xMidYMid meet"
          width={w}
          x={bx}
          y={by}
        />
      </svg>
      <figcaption className="guide-construct__caption">
        {c > 0
          ? `Keep one clear block of space on every side — ${Math.round(logo.clearSpace * 100)}% of the mark's height.`
          : "No clear space set for this mark yet. Set it in the kit, under Logos."}
      </figcaption>
    </figure>
  );
}
