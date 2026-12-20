import type { Ctx, PptxBox, PptxShape, PptxStep } from "./pptxModel";
import { at, attr, colorIn, kid, kids, num } from "./pptxXml";

/** A PowerPoint shape's fill, line and outline. */

const PART = 100_000;
const THIN = 9525;
const ROUND = 0.166_67;
const RECTS = new Set([
  "rect",
  "snip1Rect",
  "snip2SameRect",
  "snip2DiagRect",
  "snipRoundRect",
  "flowChartProcess",
]);
const ROUNDS = new Set([
  "roundRect",
  "round1Rect",
  "round2SameRect",
  "round2DiagRect",
  "flowChartAlternateProcess",
  "flowChartTerminator",
]);
const ELLIPSES = new Set(["ellipse", "flowChartConnector"]);
const LINES = new Set(["line", "straightConnector1"]);
/** A fill's color: plain, or the first stop of a gradient. */
export const fillIn = (holder: Element | null, ctx: Ctx): string | null => {
  if (!holder || kid(holder, "noFill")) {
    return null;
  }
  const solid = kid(holder, "solidFill");
  if (solid) {
    return colorIn(solid, ctx.theme, ctx.map);
  }
  const [stop] = kids(at(holder, "gradFill", "gsLst"), "gs");
  return stop ? colorIn(stop, ctx.theme, ctx.map) : null;
};

const hasFill = (holder: Element | null) =>
  ["noFill", "solidFill", "gradFill", "blipFill", "pattFill"].some((name) =>
    kid(holder, name)
  );

interface Paint {
  fill: string | null;
  stroke: string | null;
  strokeWidth: number;
}

const paintOf = (el: Element, ctx: Ctx): Paint => {
  const pr = kid(el, "spPr");
  const style = kid(el, "style");
  const ln = kid(pr, "ln");
  const ref = kid(style, "lnRef");
  const fillRef = kid(style, "fillRef");
  const refFill =
    fillRef && (num(fillRef, "idx") ?? 0) > 0
      ? colorIn(fillRef, ctx.theme, ctx.map)
      : null;
  const refLine =
    ref && (num(ref, "idx") ?? 0) > 0 ? colorIn(ref, ctx.theme, ctx.map) : null;
  const stroke = ln && hasFill(ln) ? fillIn(ln, ctx) : refLine;
  return {
    fill: hasFill(pr) ? fillIn(pr, ctx) : refFill,
    stroke,
    strokeWidth: stroke ? (num(ln, "w") ?? THIN) : 0,
  };
};

const POINTS: Record<string, PptxStep["op"]> = {
  cubicBezTo: "C",
  lnTo: "L",
  moveTo: "M",
  quadBezTo: "Q",
};

/** A freeform's outline, or null when it has a curve we can't follow. */
const outlineOf = (geom: Element, box: PptxBox): PptxStep[] | null => {
  const steps: PptxStep[] = [];
  for (const path of kids(kid(geom, "pathLst"), "path")) {
    const w = num(path, "w") || box.width || 1;
    const h = num(path, "h") || box.height || 1;
    for (const step of kids(path)) {
      if (step.localName === "close") {
        steps.push({ op: "Z", points: [] });
        continue;
      }
      const op = POINTS[step.localName];
      if (!op) {
        return null;
      }
      steps.push({
        op,
        points: kids(step, "pt").flatMap((pt) => [
          (num(pt, "x") ?? 0) / w,
          (num(pt, "y") ?? 0) / h,
        ]),
      });
    }
  }
  return steps.length > 0 ? steps : null;
};

/** A line's two ends, turned over as its frame is. */
const endsOf = (xfrm: Element | null): [number, number, number, number] => {
  const left = attr(xfrm, "flipH") === "1" ? 1 : 0;
  const top = attr(xfrm, "flipV") === "1" ? 1 : 0;
  return [left, top, 1 - left, 1 - top];
};

/** A rounded corner: the shape's own, or PowerPoint's usual one. */
const radiusOf = (geom: Element | null): number => {
  const [guide] = kids(kid(geom, "avLst"), "gd");
  const set = Number((attr(guide, "fmla") ?? "").replace("val ", ""));
  return Number.isFinite(set) && guide ? set / PART : ROUND;
};

/** The drawn shape, or null when it has no fill, no line, or no plain equal. */
export const shapeOf = (
  el: Element,
  box: PptxBox,
  rotation: number,
  ctx: Ctx
): PptxShape | null => {
  const paint = paintOf(el, ctx);
  if (!(paint.fill || paint.stroke)) {
    return null;
  }
  const pr = kid(el, "spPr");
  const base = { ...paint, box, kind: "shape" as const, radius: 0, rotation };
  const custom = kid(pr, "custGeom");
  if (custom) {
    const outline = outlineOf(custom, box);
    if (!outline) {
      ctx.deck.skipped += 1;
      return null;
    }
    return { ...base, outline, tool: "vector" };
  }
  const geom = kid(pr, "prstGeom");
  const preset = attr(geom, "prst") ?? "rect";
  if (LINES.has(preset) || el.localName === "cxnSp") {
    return {
      ...base,
      ends: endsOf(kid(pr, "xfrm")),
      fill: null,
      stroke: paint.stroke ?? paint.fill,
      strokeWidth: paint.strokeWidth || THIN,
      tool: "line",
    };
  }
  if (RECTS.has(preset)) {
    return { ...base, tool: "rect" };
  }
  if (ROUNDS.has(preset)) {
    return { ...base, radius: radiusOf(geom), tool: "rounded" };
  }
  if (ELLIPSES.has(preset)) {
    return { ...base, tool: "ellipse" };
  }
  if (preset === "triangle") {
    return { ...base, tool: "triangle" };
  }
  ctx.deck.skipped += 1;
  return null;
};
