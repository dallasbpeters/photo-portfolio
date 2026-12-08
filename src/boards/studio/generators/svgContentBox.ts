/**
 * Where an SVG's drawing actually is, inside its viewBox: so a shape can be
 * sized to what it draws, not to the canvas it was drawn on. Measured by the
 * browser (getBBox), each outline in the SVG's own units, its transforms
 * applied. A background (anything covering the whole canvas) and what sits
 * in <defs>, masks and clip paths don't count.
 *
 * Null with no browser to measure in, or nothing drawn: the caller then
 * keeps the whole viewBox.
 */

export interface ContentBox {
  height: number;
  width: number;
  x: number;
  y: number;
}

const SVG_NS = "http://www.w3.org/2000/svg";
const DRAWN = "path,rect,circle,ellipse,polygon,polyline,line,text,image,use";
const HIDDEN = "defs,clipPath,mask,pattern,symbol,marker";
/** A background covers this much of the canvas, both ways. */
const BACKGROUND = 0.98;
/** Room for strokes, which getBBox leaves out: a share of the longer side. */
const PAD = 0.01;
const KEEP = 32;
const VIEWBOX_SEPARATOR = /[\s,]+/;

const made = new Map<string, ContentBox | null>();

const measure = (
  inner: string,
  vb: [number, number, number, number]
): ContentBox | null => {
  const [, , vw, vh] = vb;
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", vb.join(" "));
  svg.setAttribute("width", String(vw));
  svg.setAttribute("height", String(vh));
  svg.setAttribute(
    "style",
    "position:fixed;left:-100000px;top:0;visibility:hidden;pointer-events:none"
  );
  svg.innerHTML = inner;
  document.body.append(svg);
  try {
    const toRoot = svg.getScreenCTM()?.inverse();
    if (!toRoot) {
      return null;
    }
    let left = Number.POSITIVE_INFINITY;
    let top = Number.POSITIVE_INFINITY;
    let right = Number.NEGATIVE_INFINITY;
    let bottom = Number.NEGATIVE_INFINITY;
    for (const el of svg.querySelectorAll<SVGGraphicsElement>(DRAWN)) {
      const screen = el.getScreenCTM();
      if (el.closest(HIDDEN) || !screen) {
        continue;
      }
      const bb = el.getBBox();
      const m = toRoot.multiply(screen);
      const corners = [
        [bb.x, bb.y],
        [bb.x + bb.width, bb.y],
        [bb.x, bb.y + bb.height],
        [bb.x + bb.width, bb.y + bb.height],
      ].map(([px = 0, py = 0]) => new DOMPoint(px, py).matrixTransform(m));
      const xs = corners.map((p) => p.x);
      const ys = corners.map((p) => p.y);
      const w = Math.max(...xs) - Math.min(...xs);
      const h = Math.max(...ys) - Math.min(...ys);
      if (w >= vw * BACKGROUND && h >= vh * BACKGROUND) {
        continue;
      }
      left = Math.min(left, ...xs);
      top = Math.min(top, ...ys);
      right = Math.max(right, ...xs);
      bottom = Math.max(bottom, ...ys);
    }
    if (!(right > left || bottom > top)) {
      return null;
    }
    const pad = Math.max(right - left, bottom - top) * PAD;
    return {
      height: Math.max(bottom - top, 1e-3) + pad * 2,
      width: Math.max(right - left, 1e-3) + pad * 2,
      x: left - pad,
      y: top - pad,
    };
  } finally {
    svg.remove();
  }
};

/** The drawing's box in the viewBox's units, worked out once per drawing. */
export const contentBox = (
  inner: string,
  viewBox: string
): ContentBox | null => {
  if (typeof document === "undefined" || !document.body) {
    return null;
  }
  const vb = viewBox.trim().split(VIEWBOX_SEPARATOR).map(Number);
  if (vb.length !== 4 || vb.some((n) => !Number.isFinite(n))) {
    return null;
  }
  const key = `${viewBox}|${inner}`;
  if (!made.has(key)) {
    if (made.size > KEEP) {
      made.clear();
    }
    made.set(key, measure(inner, vb as [number, number, number, number]));
  }
  return made.get(key) ?? null;
};
