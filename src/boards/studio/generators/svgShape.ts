import { svgPart } from "./logoShape";

/**
 * An SVG as one shape for the Shapes tool: every outline in it (paths, and
 * rects, circles, ellipses, polygons and lines made into paths) as one path,
 * with the matrix that brings its viewBox to the tool's unit shape, centred
 * on the origin and one unit out at most. Colored like any other shape, so
 * the SVG's own colors are left behind; so are transforms inside it.
 */

export interface SvgUnit {
  d: string;
  /** [a, b, c, d, e, f]: the viewBox into the unit shape. */
  m: [number, number, number, number, number, number];
}

const ELEMENT = /<(path|rect|circle|ellipse|polygon|polyline|line)\b([^>]*)>/gi;
const ATTR = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*("([^"]*)"|'([^']*)')/g;
const NUMBERS = /-?\d*\.?\d+(?:e[-+]?\d+)?/gi;

const attrsOf = (source: string): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const m of source.matchAll(ATTR)) {
    out[(m[1] ?? "").toLowerCase()] = m[3] ?? m[4] ?? "";
  }
  return out;
};

/** One attribute's text, or "" when the element does not have it. */
const text = (a: Record<string, string>, key: string) => a[key] ?? "";

const n = (a: Record<string, string>, key: string) =>
  Number.parseFloat(text(a, key)) || 0;

const ellipse = (cx: number, cy: number, rx: number, ry: number) =>
  rx > 0 && ry > 0
    ? `M${cx - rx} ${cy}A${rx} ${ry} 0 1 0 ${cx + rx} ${cy}A${rx} ${ry} 0 1 0 ${cx - rx} ${cy}Z`
    : "";

const points = (list: string, close: boolean) => {
  const nums = list.match(NUMBERS) ?? [];
  if (nums.length < 4) {
    return "";
  }
  const pairs: string[] = [];
  for (let i = 0; i + 1 < nums.length; i += 2) {
    pairs.push(`${nums[i]} ${nums[i + 1]}`);
  }
  return `M${pairs.join("L")}${close ? "Z" : ""}`;
};

/** One element's outline as path data, or "" when it draws nothing. */
const outlineOf = (tag: string, a: Record<string, string>): string => {
  switch (tag) {
    case "path":
      return text(a, "d");
    case "rect": {
      const w = n(a, "width");
      const h = n(a, "height");
      const x = n(a, "x");
      const y = n(a, "y");
      return w > 0 && h > 0 ? `M${x} ${y}H${x + w}V${y + h}H${x}Z` : "";
    }
    case "circle":
      return ellipse(n(a, "cx"), n(a, "cy"), n(a, "r"), n(a, "r"));
    case "ellipse":
      return ellipse(n(a, "cx"), n(a, "cy"), n(a, "rx"), n(a, "ry"));
    case "polygon":
      return points(text(a, "points"), true);
    case "polyline":
      return points(text(a, "points"), false);
    case "line":
      return `M${n(a, "x1")} ${n(a, "y1")}L${n(a, "x2")} ${n(a, "y2")}`;
    default:
      return "";
  }
};

const KEEP = 16;
const made = new Map<string, SvgUnit | null>();

const unitOf = (svg: string): SvgUnit | null => {
  const part = svgPart(svg);
  if (!part) {
    return null;
  }
  const d = [...part.inner.matchAll(ELEMENT)]
    .map((m) => outlineOf((m[1] ?? "").toLowerCase(), attrsOf(m[2] ?? "")))
    .filter(Boolean)
    .join("");
  const [x = 0, y = 0, w = 0, h = 0] = (part.viewBox.match(NUMBERS) ?? []).map(
    Number
  );
  if (!(d && w > 0 && h > 0)) {
    return null;
  }
  const s = 2 / Math.max(w, h);
  return {
    d,
    m: [s, 0, 0, s, -(x + w / 2) * s, -(y + h / 2) * s],
  };
};

/** The SVG's shape, worked out once per SVG. Null when it has no outline. */
export const svgUnit = (svg: string): SvgUnit | null => {
  if (!made.has(svg)) {
    // A few SVGs are in play at once; forget the rest rather than grow.
    if (made.size > KEEP) {
      made.clear();
    }
    made.set(svg, unitOf(svg));
  }
  return made.get(svg) ?? null;
};

/** Matrix `outer` applied after `inner`, both as SVG's matrix(). */
export const times = (
  outer: number[],
  inner: number[]
): [number, number, number, number, number, number] => {
  const [a = 1, b = 0, c = 0, d = 1, e = 0, f = 0] = outer;
  const [p = 1, q = 0, r = 0, s = 1, t = 0, u = 0] = inner;
  return [
    a * p + c * q,
    b * p + d * q,
    a * r + c * s,
    b * r + d * s,
    a * t + c * u + e,
    b * t + d * u + f,
  ];
};
