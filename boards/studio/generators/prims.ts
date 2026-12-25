import { r2, svgDoc } from "../rng";
import type { RenderContext } from "../types";
import { paintOf } from "./mosaicSvg";

/**
 * Simple shapes, drawn two ways: as an SVG (the file that goes on the board)
 * and straight onto the preview canvas, so a tool builds its picture once.
 * Colors may carry alpha (#rrggbbaa).
 */
export type Prim =
  | { fill: string; r: number; t: "circle"; x: number; y: number }
  | {
      fill?: string | null;
      pts: number[];
      stroke?: string | null;
      sw?: number;
      t: "poly";
    }
  | {
      clip?: string;
      d: string;
      fill?: string | null;
      /** An affine transform [a, b, c, d, e, f], as SVG's matrix(). */
      m?: number[];
      stroke?: string | null;
      sw?: number;
      t: "path";
    };

const strokeOf = (color: string | null | undefined, width = 1) => {
  if (!color) {
    return "";
  }
  const paint = paintOf(color);
  if (!paint) {
    return "";
  }
  return ` ${paint.replace("fill=", "stroke=").replace("fill-opacity=", "stroke-opacity=")} stroke-width="${r2(width)}" stroke-linejoin="round" stroke-linecap="round"`;
};

const fillOf = (color: string | null | undefined) =>
  color ? (paintOf(color) ?? 'fill="none"') : 'fill="none"';

const primSvg = (p: Prim, index: number): string => {
  if (p.t === "circle") {
    const paint = paintOf(p.fill);
    return paint
      ? `<circle cx="${r2(p.x)}" cy="${r2(p.y)}" r="${r2(p.r)}" ${paint}/>`
      : "";
  }
  if (p.t === "poly") {
    return `<polygon points="${p.pts.map(r2).join(" ")}" ${fillOf(p.fill)}${strokeOf(p.stroke, p.sw)}/>`;
  }
  const m = p.m
    ? ` transform="matrix(${p.m.map((n) => Math.round(n * 1e4) / 1e4).join(" ")})"`
    : "";
  const clipId = `ridge-clip-${index}`;
  const def = p.clip
    ? `<defs><clipPath id="${clipId}"><path d="${p.clip}"/></clipPath></defs>`
    : "";
  const clip = p.clip ? ` clip-path="url(#${clipId})"` : "";
  return `${def}<path${clip} d="${p.d}"${m} ${fillOf(p.fill)}${strokeOf(p.stroke, p.sw)}/>`;
};

/** The shapes as an SVG document, over a ground color if there is one. */
export const primsDoc = (
  prims: Prim[],
  ctx: RenderContext,
  ground: string | null
): string => {
  const paint = ground ? paintOf(ground) : null;
  const back = paint
    ? `<rect width="${ctx.width}" height="${ctx.height}" ${paint}/>`
    : "";
  return svgDoc(ctx.width, ctx.height, back + prims.map(primSvg).join(""));
};

const tracePoly = (g: CanvasRenderingContext2D, pts: number[]) => {
  g.beginPath();
  for (let i = 0; i < pts.length; i += 2) {
    const x = pts[i] ?? 0;
    const y = pts[i + 1] ?? 0;
    if (i === 0) {
      g.moveTo(x, y);
    } else {
      g.lineTo(x, y);
    }
  }
  g.closePath();
};

const paint = (
  g: CanvasRenderingContext2D,
  p: { fill?: string | null; stroke?: string | null; sw?: number },
  path?: Path2D
) => {
  if (p.fill) {
    g.fillStyle = p.fill;
    if (path) {
      g.fill(path);
    } else {
      g.fill();
    }
  }
  if (p.stroke) {
    g.strokeStyle = p.stroke;
    g.lineWidth = p.sw ?? 1;
    g.lineJoin = "round";
    g.lineCap = "round";
    if (path) {
      g.stroke(path);
    } else {
      g.stroke();
    }
  }
};

/** The same shapes on a canvas of any size (the preview). */
export const drawPrims = (
  g: CanvasRenderingContext2D,
  prims: Prim[],
  ctx: RenderContext,
  ground: string | null
) => {
  const { height, width } = g.canvas;
  g.save();
  g.clearRect(0, 0, width, height);
  g.scale(width / ctx.width, height / ctx.height);
  if (ground) {
    g.fillStyle = ground;
    g.fillRect(0, 0, ctx.width, ctx.height);
  }
  for (const p of prims) {
    if (p.t === "circle") {
      g.fillStyle = p.fill;
      g.beginPath();
      g.arc(p.x, p.y, Math.max(0, p.r), 0, Math.PI * 2);
      g.fill();
    } else if (p.t === "poly") {
      tracePoly(g, p.pts);
      paint(g, p);
    } else {
      g.save();
      if (p.m) {
        const [a = 1, b = 0, c = 0, d = 1, e = 0, f = 0] = p.m;
        g.transform(a, b, c, d, e, f);
      }
      if (p.clip) {
        g.clip(new Path2D(p.clip));
      }
      paint(g, p, new Path2D(p.d));
      g.restore();
    }
  }
  g.restore();
};
