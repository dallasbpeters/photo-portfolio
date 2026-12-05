import paper from "paper";
import { parseFontRef } from "../../../config/fontRef.js";
import { FONT_CHOICES } from "../../../config/theme.js";
import { uploadedRefFor } from "../../theme/uploadedFamilies";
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

/**
 * The site's own faces carry a suffix in their CSS name ("Inter Variable",
 * "Exposure[0]") that no font service knows them by.
 */
const SITE_SUFFIX = /(?:\s+Variable|\[\d+\])$/i;

/** The first family in a CSS list, without quotes or the site's suffix. */
const firstFamily = (family: string): string =>
  (family.split(",")[0] ?? "")
    .trim()
    .replace(QUOTES, "")
    .replace(SITE_SUFFIX, "");

/**
 * One of the app's own faces as a font ref ("p:geist"), by its id or its
 * name in any case. The font picker hands back an app face as its bare id
 * ("geist"), which no font service knows: asked for on Google as "geist",
 * it was refused, since Google only knows "Geist".
 */
const appFontRef = (name: string): string | null => {
  const lower = name.toLowerCase();
  const app = FONT_CHOICES.find(
    (choice) => choice.id === lower || choice.label.toLowerCase() === lower
  );
  return app ? `p:${app.id}` : null;
};

/** A font picker's value as a font ref, when it names one of the app's faces. */
export const asFontRef = (value: string): string =>
  parseFontRef(value) || OUTLINE_FAMILIES.includes(value)
    ? value
    : (appFontRef(value) ?? value);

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
  const app = appFontRef(name);
  if (app) {
    return app;
  }
  // A kit's uploaded font: its own files, not Google's.
  const uploaded = uploadedRefFor(name);
  if (uploaded) {
    return uploaded;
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
 * One text as shapes in its place, painted as it was: a group named after
 * the words, holding one compound path per letter, so each letter can be
 * picked and changed on its own (holes, like the inside of an o, stay
 * holes). Returns the family it couldn't find instead, when it couldn't.
 */
export const textToPath = async (
  text: paper.PointText
): Promise<paper.Group | string> => {
  const family = String(text.fontFamily ?? "");
  // The picker's own ref when the font was chosen here; else a guess from
  // the family name, for text that came in with the file.
  const chosen = text.data?.fontRef;
  const source =
    typeof chosen === "string" && chosen
      ? asFontRef(chosen)
      : outlineSourceFor(family);
  const font = source
    ? await outlineFontReady(source, weightOf(text.fontWeight))
    : null;
  if (!font) {
    return firstFamily(family) || "this font";
  }
  const size = Number(text.fontSize) || 12;
  const leading = Number(text.leading) || size * 1.2;
  const letters: paper.CompoundPath[] = [];
  text.content.split("\n").forEach((line, i) => {
    const width = font.getAdvanceWidth(line, size);
    // One path per glyph, kerning applied, laid out as the line is.
    const glyphs = font.getPaths(
      line,
      lineStart(text, width),
      i * leading,
      size
    );
    for (const glyph of glyphs) {
      const data = glyph.toPathData(3);
      // A space has no outline to draw.
      if (data) {
        letters.push(new paper.CompoundPath({ insert: false, pathData: data }));
      }
    }
  });
  const word = new paper.Group({
    children: letters,
    insert: false,
    name: text.content.replace(SPACES, " ").trim().slice(0, 40),
  });
  word.fillColor = text.fillColor;
  word.strokeColor = text.strokeColor;
  word.strokeWidth = text.strokeWidth;
  word.opacity = text.opacity;
  // The text's own place, turn and scale.
  word.transform(text.matrix);
  return word;
};
