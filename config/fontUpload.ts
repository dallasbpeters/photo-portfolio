/**
 * Fonts a brand owns as files: uploaded to the public blob store, one file
 * per cut, with a small stylesheet beside them that declares each cut as an
 * @font-face. The kit's typeface stores a ref to that stylesheet
 * (config/fontRef.ts, `u:`), so a guide, a board or a published page loads
 * it the way it loads a Google family, with no lookup.
 *
 * Shared by the uploader (to read the files and write the stylesheet) and the
 * signing handler (to know what it may accept).
 */

/** The formats a brand font can arrive in, by extension. */
const FORMATS = {
  otf: { css: "opentype", type: "font/otf" },
  ttf: { css: "truetype", type: "font/ttf" },
  woff: { css: "woff", type: "font/woff" },
  woff2: { css: "woff2", type: "font/woff2" },
} as const;

type Extension = keyof typeof FORMATS;

/** What the signing handler accepts under brand-fonts/. */
export const FONT_UPLOAD_TYPES = [
  ...Object.values(FORMATS).map((f) => f.type),
  "text/css",
] as const;

export const FONT_ACCEPT = ".woff2,.woff,.ttf,.otf";

export const FONT_REFUSAL = "Choose WOFF2, WOFF, TTF or OTF font files";

/** Files per family: every weight and its italic, with room to spare. */
export const MAX_FONT_FILES = 24;

/** 10 MB: a large CJK face fits; a mistaken upload doesn't. */
export const MAX_FONT_BYTES = 10 * 1024 * 1024;

const EXTENSION = /\.([a-z0-9]+)$/i;

export const fontExtension = (name: string): Extension | null => {
  const ext = name.match(EXTENSION)?.[1]?.toLowerCase();
  return ext && ext in FORMATS ? (ext as Extension) : null;
};

/** The MIME type to upload a font file under, read from its extension. */
export const fontFileType = (name: string): string | null => {
  const ext = fontExtension(name);
  return ext ? FORMATS[ext].type : null;
};

/** Weight words as foundries put them in file names, heaviest match first. */
const WEIGHTS: [RegExp, number][] = [
  [/(extra|ultra)[\s_-]?black|heavy/i, 900],
  [/black/i, 900],
  [/(extra|ultra)[\s_-]?bold/i, 800],
  [/(semi|demi)[\s_-]?bold/i, 600],
  [/bold/i, 700],
  [/medium/i, 500],
  [/(extra|ultra)[\s_-]?light/i, 200],
  [/hairline|thin/i, 100],
  [/light/i, 300],
  [/book|regular|normal|roman/i, 400],
];

const ITALIC = /italic|oblique/i;
const NUMERIC_WEIGHT = /(?:^|[\s_-])([1-9]00)(?:$|[\s_-])/;
const STYLE_WORDS =
  /[\s_-]*((extra|ultra|semi|demi)[\s_-]?)?(black|heavy|bold|medium|light|thin|hairline|book|regular|normal|roman|italic|oblique|variable|vf|[1-9]00)\b/gi;
const SEPARATORS = /[_-]+/g;
const CAMEL = /([a-z])([A-Z])/g;
const SPACES = /\s+/g;
const UNSAFE = /[^A-Za-z0-9 -]/g;

/** One cut of an uploaded family. */
export interface FontCut {
  /** Its format, for the @font-face src. */
  format: string;
  style: "italic" | "normal";
  url: string;
  weight: number;
}

/** A best guess at a file's weight and style, from its name. */
export const guessCut = (
  fileName: string
): { style: "italic" | "normal"; weight: number } => {
  const base = fileName.replace(EXTENSION, "");
  const numeric = base.match(NUMERIC_WEIGHT)?.[1];
  const named = WEIGHTS.find(([pattern]) => pattern.test(base))?.[1];
  return {
    style: ITALIC.test(base) ? "italic" : "normal",
    weight: numeric ? Number(numeric) : (named ?? 400),
  };
};

/**
 * A family name from a file name: "AcmeSans-BoldItalic.woff2" is "Acme Sans".
 * Trimmed to what a font ref accepts (letters, digits, spaces, hyphens).
 */
export const guessFamily = (fileName: string): string =>
  fileName
    .replace(EXTENSION, "")
    .replace(CAMEL, "$1 $2")
    .replace(STYLE_WORDS, "")
    .replace(SEPARATORS, " ")
    .replace(UNSAFE, "")
    .replace(SPACES, " ")
    .trim()
    .slice(0, 64);

/** The format word for a file's @font-face src. */
export const fontFormat = (fileName: string): string =>
  FORMATS[fontExtension(fileName) ?? "woff2"].css;

/** A name safe to put in a blob path. */
export const fontSlug = (family: string): string =>
  family
    .toLowerCase()
    .replace(UNSAFE, "")
    .trim()
    .replace(SPACES, "-")
    .slice(0, 48) || "font";

/** The stylesheet that declares every cut of the family. */
export const fontFaceCss = (family: string, cuts: FontCut[]): string =>
  cuts
    .map(
      (cut) =>
        `@font-face {\n  font-family: "${family}";\n  src: url("${cut.url}") format("${cut.format}");\n  font-weight: ${cut.weight};\n  font-style: ${cut.style};\n  font-display: swap;\n}\n`
    )
    .join("\n");

const FACE_BLOCK = /@font-face\s*\{[^}]*\}/g;
const FACE_WEIGHT = /font-weight:\s*(\d+)/;
const FACE_STYLE = /font-style:\s*(italic|oblique|normal)/;

/**
 * Several stylesheets of one uploaded family as one: every cut each
 * declares, a later one winning where two declare the same weight and
 * style. So a family uploaded a weight at a time becomes one family with
 * all its weights, and text set in it takes the weight it asks for.
 */
export const mergeFontSheets = (
  sheets: string[]
): { css: string; weights: number[] } => {
  const cuts = new Map<string, { block: string; weight: number }>();
  for (const sheet of sheets) {
    for (const block of sheet.match(FACE_BLOCK) ?? []) {
      const weight = Number(block.match(FACE_WEIGHT)?.[1] ?? 400);
      const style = block.match(FACE_STYLE)?.[1] ?? "normal";
      cuts.set(`${weight}:${style}`, { block, weight });
    }
  }
  const ordered = [...cuts.entries()].sort(([a], [b]) => a.localeCompare(b));
  return {
    css: `${ordered.map(([, cut]) => cut.block).join("\n\n")}\n`,
    weights: [...new Set(ordered.map(([, cut]) => cut.weight))].sort(
      (a, b) => a - b
    ),
  };
};
