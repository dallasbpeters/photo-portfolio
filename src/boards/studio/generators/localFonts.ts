/**
 * A font file from the fonts installed on this computer, through the
 * browser's Local Font Access API (`queryLocalFonts`).
 *
 * This is how an Adobe Fonts face can be turned into outlines: the web
 * project will not hand its files to the page, but Creative Cloud installs
 * the same faces on the computer for desktop use, which is what lets
 * Affinity or Illustrator outline them. The desktop app allows the API; in
 * Chrome or Edge the browser asks once. Elsewhere there is no API, and this
 * finds nothing.
 *
 * Only for outlines. The file is read to draw the letters as shapes, and is
 * never put into a saved SVG: that would hand the font itself to anyone who
 * opens the file, which the licence does not allow.
 */

interface LocalFont {
  blob: () => Promise<Blob>;
  family: string;
  style: string;
}

type QueryLocalFonts = () => Promise<LocalFont[]>;

/** Weights by the words faces are named with. Heaviest words first. */
const WEIGHT_WORDS: [RegExp, number][] = [
  [/extra\s*black|ultra\s*black/i, 950],
  [/black|heavy/i, 900],
  [/extra\s*bold|ultra\s*bold/i, 800],
  [/semi\s*bold|demi\s*bold/i, 600],
  [/bold/i, 700],
  [/medium/i, 500],
  [/extra\s*light|ultra\s*light/i, 200],
  [/thin|hairline/i, 100],
  [/light/i, 300],
];

const ITALIC = /italic|oblique/i;
const NOT_ALNUM = /[^a-z0-9]/g;

/** "Proxima Nova", "proxima-nova" and "ProximaNova" all compare the same. */
const squash = (name: string) => name.toLowerCase().replace(NOT_ALNUM, "");

export const weightOfStyle = (style: string): number =>
  WEIGHT_WORDS.find(([words]) => words.test(style))?.[1] ?? 400;

/**
 * The installed face nearest `weight` in `family`, upright or italic as
 * asked; null when the API is missing, refused, or has no such family.
 */
export const pickLocalFace = <T extends Pick<LocalFont, "family" | "style">>(
  fonts: T[],
  family: string,
  weight: number,
  italic: boolean
): T | null => {
  const wanted = squash(family);
  // The same name first. Failing that, a family whose name starts with it,
  // the shortest: Adobe's CSS name can leave off a word the installed
  // family has ("neue-haas-grotesk-display" for "… Display Pro").
  let faces = fonts.filter((font) => squash(font.family) === wanted);
  if (faces.length === 0) {
    const longer = fonts.filter((font) =>
      squash(font.family).startsWith(wanted)
    );
    const shortest = Math.min(...longer.map((f) => squash(f.family).length));
    faces = longer.filter((f) => squash(f.family).length === shortest);
  }
  const sameSlant = faces.filter((f) => ITALIC.test(f.style) === italic);
  const pool = sameSlant.length > 0 ? sameSlant : faces;
  let best: T | null = null;
  let distance = Number.POSITIVE_INFINITY;
  for (const face of pool) {
    const d = Math.abs(weightOfStyle(face.style) - weight);
    if (d < distance) {
      best = face;
      distance = d;
    }
  }
  return best;
};

let installed: Promise<LocalFont[]> | null = null;

/** The computer's fonts, asked for once a session. */
const localFonts = (): Promise<LocalFont[]> => {
  const query = (window as { queryLocalFonts?: QueryLocalFonts })
    .queryLocalFonts;
  if (!query) {
    return Promise.resolve([]);
  }
  installed ??= query().catch(() => {
    // Refused (or not allowed here): ask again next time.
    installed = null;
    return [];
  });
  return installed;
};

/** The installed file for a family at a weight, or null. */
export const localFontFile = async (
  family: string,
  weight: number,
  italic = false
): Promise<ArrayBuffer | null> => {
  try {
    const face = pickLocalFace(await localFonts(), family, weight, italic);
    return face ? await (await face.blob()).arrayBuffer() : null;
  } catch {
    return null;
  }
};
