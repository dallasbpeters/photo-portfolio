import paper from "paper";
import {
  OUTLINE_FAMILIES,
  outlineFontReady,
} from "../studio/generators/vectorType";

/**
 * Text turned into shapes, so it looks the same wherever the SVG goes: the
 * board shows an SVG as a picture, and a picture can't load web fonts, so
 * live text falls back to whatever the viewer has installed.
 *
 * The face comes from the family name: one the app bundles, a Fontshare
 * face it knows, or Google Fonts for anything else. A face that can't be
 * found is reported, never swapped for another.
 */

/** Fontshare's faces by name; anything else is tried on Google Fonts. */
const FONTSHARE = new Set([
  "author",
  "bespoke serif",
  "boska",
  "cabinet grotesk",
  "chillax",
  "clash display",
  "erode",
  "gambetta",
  "general sans",
  "panchang",
  "ranade",
  "satoshi",
  "sentient",
  "supreme",
  "switzer",
  "synonym",
  "zodiak",
]);

/** Generic names and system faces: no file to read. */
const NO_FILE =
  /^(serif|sans-serif|monospace|system-ui|georgia|helvetica|arial|times)/i;
const QUOTES = /^['"]|['"]$/g;
const SPACES = /\s+/g;

const WEIGHTS: Record<string, number> = { bold: 700, normal: 400 };

/** The first family in a CSS list, without quotes. */
const firstFamily = (family: string): string =>
  (family.split(",")[0] ?? "").trim().replace(QUOTES, "");

/** What the outline service is asked for: a bundled name or a font ref. */
export const outlineSourceFor = (family: string): string | null => {
  const name = firstFamily(family);
  if (!name) {
    return null;
  }
  const bundled = OUTLINE_FAMILIES.find(
    (f) => f.toLowerCase() === name.toLowerCase()
  );
  if (bundled) {
    return bundled;
  }
  const lower = name.toLowerCase();
  if (FONTSHARE.has(lower)) {
    return `f:${lower.replace(SPACES, "-")}:${name}`;
  }
  // Generic names (serif, sans-serif) and system faces have no file to read.
  if (NO_FILE.test(name)) {
    return null;
  }
  return `g:${name}`;
};

const weightOf = (weight: unknown): number => {
  const n = Number(weight);
  if (Number.isFinite(n) && n > 0) {
    return n;
  }
  return WEIGHTS[String(weight)] ?? 400;
};

/**
 * Where each line starts, from the text's justification, in the text's own
 * frame: its point is its origin there (paper keeps the point in the
 * text's matrix, applied after).
 */
const lineStart = (text: paper.PointText, width: number): number => {
  if (text.justification === "center") {
    return -width / 2;
  }
  if (text.justification === "right") {
    return -width;
  }
  return 0;
};

/**
 * One text as a compound path in its place, painted as it was. Returns the
 * family it couldn't find instead, when it couldn't.
 */
export const textToPath = async (
  text: paper.PointText
): Promise<paper.CompoundPath | string> => {
  const family = String(text.fontFamily ?? "");
  // The picker's own ref when the font was chosen here; else a guess from
  // the family name, for text that came in with the file.
  const chosen = text.data?.fontRef;
  const source =
    typeof chosen === "string" && chosen ? chosen : outlineSourceFor(family);
  const font = source
    ? await outlineFontReady(source, weightOf(text.fontWeight))
    : null;
  if (!font) {
    return firstFamily(family) || "this font";
  }
  const size = Number(text.fontSize) || 12;
  const leading = Number(text.leading) || size * 1.2;
  const data = text.content
    .split("\n")
    .map((line, i) => {
      const width = font.getAdvanceWidth(line, size);
      return font
        .getPath(line, lineStart(text, width), i * leading, size)
        .toPathData(3);
    })
    .join(" ");
  const shape = new paper.CompoundPath({ insert: false, pathData: data });
  shape.fillColor = text.fillColor;
  shape.strokeColor = text.strokeColor;
  shape.strokeWidth = text.strokeWidth;
  shape.opacity = text.opacity;
  // The text's own place, turn and scale.
  shape.transform(text.matrix);
  return shape;
};
