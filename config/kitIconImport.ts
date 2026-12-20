import type {
  KitIcon,
  KitIconPart,
  KitIconSet,
  KitIconTag,
} from "./kitIcons.js";

/**
 * Turns an SVG file into a kit icon, for the kit editor's Icons panel.
 *
 * Only plain shapes are kept (path, circle, rect, line, polyline, polygon,
 * ellipse), with their geometry; groups are opened up. A shape in a second
 * stroke color becomes an accent part, so a two-tone icon keeps its accent.
 * A shape drawn with a fill and no stroke becomes a filled part (a dot).
 * Anything else (text, images, gradients, transforms) is left out, and the
 * result says so. The kit's sanitizer (cleanKitIcons) runs on everything
 * after this, so this is a convenience, not the safety check.
 */

const SHAPES = new Set<string>([
  "circle",
  "ellipse",
  "line",
  "path",
  "polygon",
  "polyline",
  "rect",
]);
const GEOMETRY = [
  "cx",
  "cy",
  "d",
  "height",
  "points",
  "r",
  "rx",
  "ry",
  "width",
  "x",
  "x1",
  "x2",
  "y",
  "y1",
  "y2",
];
const NOT_A_NAME = /[^a-z\d]+/g;
const EDGE_DASHES = /^-+|-+$/g;
const SVG_EXTENSION = /\.svg$/i;
const NO_PAINT = new Set(["", "none", "transparent"]);
const LIST_GAP = /[\s,]+/;

/** A file name as an icon name: "Arrow Right.svg" → "arrow-right". */
export const iconNameFrom = (fileName: string): string =>
  fileName
    .replace(SVG_EXTENSION, "")
    .toLowerCase()
    .replace(NOT_A_NAME, "-")
    .replace(EDGE_DASHES, "")
    .slice(0, 48) || "icon";

/** The set's drawing rules as one SVG states them, to start an empty set. */
export interface SvgDrawing {
  cap?: KitIconSet["cap"];
  grid?: number;
  join?: KitIconSet["join"];
  stroke?: number;
}

export interface SvgImport {
  drawing: SvgDrawing;
  icon: KitIcon | null;
  /** What was left out, in plain words, or empty. */
  skipped: string[];
}

/** A presentation value, from the attribute or an inline style. */
const paint = (el: Element, key: string): string => {
  const style = el.getAttribute("style") ?? "";
  const inline = style
    .split(";")
    .map((rule) => rule.split(":").map((s) => s.trim()))
    .find(([k]) => k === key)?.[1];
  return (inline ?? el.getAttribute(key) ?? "").trim().toLowerCase();
};

/** A value the shape inherits from its nearest ancestor that sets it. */
const inherited = (el: Element, key: string): string => {
  for (let at: Element | null = el; at; at = at.parentElement) {
    const value = paint(at, key);
    if (value) {
      return value;
    }
  }
  return "";
};

const drawingOf = (svg: Element): SvgDrawing => {
  const view = (svg.getAttribute("viewBox") ?? "").split(LIST_GAP).map(Number);
  const side = view.length === 4 ? Math.max(view[2] ?? 0, view[3] ?? 0) : 0;
  const width = Number(svg.getAttribute("width"));
  const grid = [side, width].find((n) => n > 0);
  const stroke = Number(inherited(svg, "stroke-width"));
  const cap = inherited(svg, "stroke-linecap");
  const join = inherited(svg, "stroke-linejoin");
  return {
    ...(cap === "butt" || cap === "round" || cap === "square" ? { cap } : {}),
    ...(grid ? { grid } : {}),
    ...(join === "bevel" || join === "miter" || join === "round"
      ? { join }
      : {}),
    ...(stroke > 0 ? { stroke } : {}),
  };
};

const partOf = (el: Element): KitIconPart => {
  const attrs: Record<string, string> = {};
  for (const key of GEOMETRY) {
    const value = el.getAttribute(key);
    if (value !== null) {
      attrs[key] = value.trim();
    }
  }
  const stroke = inherited(el, "stroke");
  const fill = inherited(el, "fill");
  const filled = NO_PAINT.has(stroke) && !NO_PAINT.has(fill || "black");
  return {
    attrs,
    ...(filled ? { filled: true } : {}),
    tag: el.tagName as KitIconTag,
  };
};

/** The color a shape is drawn in, for telling main parts from accents. */
const colorOf = (el: Element): string => {
  const stroke = inherited(el, "stroke");
  return NO_PAINT.has(stroke) ? inherited(el, "fill") : stroke;
};

/** The shapes the kit can keep, noting in skipped what it can't. */
const shapesIn = (svg: Element, skipped: Set<string>): Element[] => {
  const shapes: Element[] = [];
  for (const el of svg.querySelectorAll("*")) {
    const tag = el.tagName;
    if (tag === "text" || tag === "image" || tag === "use") {
      skipped.add(tag === "use" ? "reused shapes" : `${tag} elements`);
    } else if (!SHAPES.has(tag) || el.closest("defs, clipPath, mask, symbol")) {
      // Not a shape, or one that only shapes something else.
    } else if (el.closest("[transform]")) {
      skipped.add("shapes moved with a transform");
    } else {
      shapes.push(el);
    }
  }
  return shapes;
};

export function iconFromSvg(
  source: string,
  name: string,
  group: string
): SvgImport {
  const doc = new DOMParser().parseFromString(source, "image/svg+xml");
  const svg = doc.documentElement;
  if (!svg || doc.querySelector("parsererror") || svg.tagName !== "svg") {
    return { drawing: {}, icon: null, skipped: ["not an SVG file"] };
  }
  const skipped = new Set<string>();
  const shapes = shapesIn(svg, skipped);
  if (shapes.length === 0) {
    return {
      drawing: drawingOf(svg),
      icon: null,
      skipped: [...skipped, "no shapes the kit can keep"],
    };
  }
  // The color most shapes are drawn in is the main color; any other is accent.
  const counts = new Map<string, number>();
  for (const el of shapes) {
    const color = colorOf(el);
    counts.set(color, (counts.get(color) ?? 0) + 1);
  }
  const main = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const accent: number[] = [];
  let accentColor = "";
  shapes.forEach((el, i) => {
    const color = colorOf(el);
    if (counts.size > 1 && color !== main) {
      accent.push(i);
      accentColor ||= color;
    }
  });
  return {
    drawing: drawingOf(svg),
    icon: {
      accent,
      ...(accentColor.startsWith("#") && accentColor.length === 7
        ? { color: accentColor }
        : {}),
      group: group.trim() || "Icons",
      name: iconNameFrom(name),
      parts: shapes.map(partOf),
    },
    skipped: [...skipped],
  };
}

/** An icon set with icons added: a name already in the set is replaced. */
export function withIcons(
  set: KitIconSet,
  icons: KitIcon[],
  drawing: SvgDrawing
): KitIconSet {
  const incoming = new Map(icons.map((icon) => [icon.name, icon]));
  const kept = set.icons.map((icon) => incoming.get(icon.name) ?? icon);
  const added = icons.filter(
    (icon) => !set.icons.some((own) => own.name === icon.name)
  );
  // An empty set takes its drawing rules from the first file added.
  const start = set.icons.length === 0 ? drawing : {};
  return { ...set, ...start, icons: [...kept, ...added] };
}
