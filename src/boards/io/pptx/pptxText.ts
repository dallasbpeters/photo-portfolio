import {
  familyOf,
  type Holder,
  type PptxBox,
  type PptxParagraph,
  type PptxText,
} from "./pptxModel";
import {
  at,
  attr,
  type ColorMap,
  colorIn,
  flag,
  kid,
  kids,
  num,
  type Theme,
} from "./pptxXml";

/**
 * The words of a PowerPoint shape and how they are set. Most of it is not on
 * the shape: a title takes its size from the layout's title, that from the
 * master's, and that from the master's text styles. Each setting is the
 * first one found on the way up.
 */

/** What is being read: a slide, a layout shown as one, or what is under it. */
export type Shown = "decor" | "layout" | "slide";

const PART = 100_000;
/** In hundredths of a point, as the file has it. */
const DEFAULT_SIZE = 1800;
/** A line's own height, which PowerPoint's 100% means. */
const LINE = 1.2;
const INSET_X = 91_440;
const INSET_Y = 45_720;
const POINT = 12_700;
/** About how wide a letter is, in em: for words that don't wrap. */
const LETTER = 0.6;
const LABELS: Record<string, string> = {
  body: "Text",
  ctrTitle: "Title",
  subTitle: "Subtitle",
  title: "Title",
};
const ALIGNS: Record<string, PptxText["align"]> = { ctr: "center", r: "right" };
const VALIGNS: Record<string, PptxText["valign"]> = {
  b: "bottom",
  ctr: "middle",
};

const hasWords = (paragraphs: PptxParagraph[]) =>
  paragraphs.some((p) => p.runs.some((r) => r.text.trim()));

const wordsOf = (el: Element): string => {
  if (el.localName === "br") {
    return "\n";
  }
  return el.localName === "r" || el.localName === "fld"
    ? (kid(el, "t")?.textContent ?? "")
    : "";
};

/** Whether a line has a bullet; null when this style doesn't say. */
const bulletIn = (pr: Element | null): boolean | null => {
  if (kid(pr, "buNone")) {
    return false;
  }
  return kid(pr, "buChar") || kid(pr, "buAutoNum") ? true : null;
};

/** The first of these to give an answer. */
const first = <T>(
  from: (Element | null)[],
  read: (el: Element) => T | null
): T | null => {
  for (const el of from) {
    const found = el ? read(el) : null;
    if (found !== null) {
      return found;
    }
  }
  return null;
};

const masterStyle = (master: Element | null, ph: Holder | null) => {
  let name = "otherStyle";
  if (ph) {
    name = familyOf(ph.type) === "title" ? "titleStyle" : "bodyStyle";
  }
  return at(master, "txStyles", name);
};

interface Source {
  /** The placeholders it follows: its layout's, then its master's. */
  above: (Element | null)[];
  box: PptxBox;
  defaults: Element | null;
  el: Element;
  map: ColorMap;
  master: Element | null;
  ph: Holder | null;
  rotation: number;
  shown: Shown;
  theme: Theme;
}

const levelOf = (p: Element | null | undefined) =>
  `lvl${(num(kid(p, "pPr"), "lvl") ?? 0) + 1}pPr`;

const defaultsIn = (styles: (Element | null)[]) =>
  styles.map((one) => kid(one, "defRPr"));

/** A line's styles, its own first. */
const stylesOf = (p: Element | undefined, lists: (Element | null)[]) => [
  kid(p, "pPr"),
  ...lists.map((list) => kid(list, levelOf(p))),
];

const isOn = (marks: (Element | null)[], name: string) =>
  first(marks, (one) => flag(one, name)) ?? false;

const paragraphOf = (p: Element, lists: (Element | null)[]): PptxParagraph => {
  const styles = stylesOf(p, lists);
  return {
    bullet: first(styles, bulletIn) ?? false,
    runs: kids(p).flatMap((r) => {
      const text = wordsOf(r);
      const marks = [kid(r, "rPr"), ...defaultsIn(styles)];
      return text
        ? [{ bold: isOn(marks, "b"), italic: isOn(marks, "i"), text }]
        : [];
    }),
  };
};

/**
 * The one plain word that stands for a placeholder: where it is empty, or
 * says only "Click to edit…". Undefined: it has words of its own. Null: it
 * has none, and is no place for words.
 */
const promptOf = (
  { el, ph, shown }: Source,
  paragraphs: PptxParagraph[]
): string | null | undefined => {
  const custom = flag(at(el, "nvSpPr", "nvPr", "ph"), "hasCustomPrompt");
  const asks = ph !== null && shown === "layout" && !custom;
  if (hasWords(paragraphs) && !asks) {
    return undefined;
  }
  return (ph && LABELS[ph.type === "obj" ? "body" : ph.type]) || null;
};

/** The box the words fill: the shape's, less the room kept around them. */
const innerBox = (
  box: PptxBox,
  boxes: (Element | null)[],
  size: number,
  paragraphs: PptxParagraph[]
): PptxBox => {
  const inset = (side: string, or: number) =>
    first(boxes, (one) => num(one, side)) ?? or;
  const [left, top] = [inset("lIns", INSET_X), inset("tIns", INSET_Y)];
  const longest = Math.max(
    ...paragraphs.map((p) => p.runs.reduce((n, r) => n + r.text.length, 0)),
    1
  );
  const unwrapped =
    attr(boxes[0], "wrap") === "none" ? longest * size * LETTER * POINT : 1;
  return {
    height: Math.max(
      box.height - top - inset("bIns", INSET_Y),
      size * LINE * POINT
    ),
    width: Math.max(box.width - left - inset("rIns", INSET_X), unwrapped),
    x: box.x + left,
    y: box.y + top,
  };
};

const faceOf = (
  marks: (Element | null)[],
  ph: Holder | null,
  theme: Theme
): string | null => {
  const face = first(marks, (one) => attr(kid(one, "latin"), "typeface"));
  if (face === "+mj-lt") {
    return theme.major;
  }
  if (face && face !== "+mn-lt") {
    return face;
  }
  const heading = !face && ph && familyOf(ph.type) === "title";
  return heading ? theme.major : theme.minor;
};

export const textOf = (source: Source): PptxText | null => {
  const { above, box, defaults, el, map, master, ph, shown, theme } = source;
  const bodies = [el, ...above].map((one) => kid(one, "txBody"));
  const lists = [
    ...bodies.map((one) => kid(one, "lstStyle")),
    masterStyle(master, ph),
    ...(ph ? [] : [defaults]),
  ];
  const lines = kids(bodies[0], "p");
  const paragraphs = lines.map((p) => paragraphOf(p, lists));
  const prompt = promptOf(source, paragraphs);
  if (prompt === null) {
    return null;
  }

  // The layer has one size and color: those of its first words.
  const says = (r: Element) => wordsOf(r).trim() !== "";
  const lead = lines.find((p) => kids(p).some(says)) ?? lines[0];
  const styles = stylesOf(lead, lists);
  const marks = [kid(kids(lead).find(says), "rPr"), ...defaultsIn(styles)];
  const boxes = bodies.map((one) => kid(one, "bodyPr"));
  const shrink = num(kid(boxes[0], "normAutofit"), "fontScale") ?? PART;
  const points = (first(marks, (one) => num(one, "sz")) ?? DEFAULT_SIZE) / 100;
  const size = points * (shrink / PART);
  const spread = first(styles, (one) => num(at(one, "lnSpc", "spcPct"), "val"));
  const shownLines = prompt
    ? [
        {
          bullet: false,
          runs: [{ bold: isOn(marks, "b"), italic: false, text: prompt }],
        },
      ]
    : paragraphs;
  return {
    align: ALIGNS[first(styles, (one) => attr(one, "algn")) ?? ""] ?? "left",
    box: innerBox(box, boxes, size, shownLines),
    cap: first(marks, (one) => attr(one, "cap")) === "all",
    color:
      first(marks, (one) => colorIn(kid(one, "solidFill"), theme, map)) ??
      colorIn(at(el, "style", "fontRef"), theme, map) ??
      theme.colors.dk1 ??
      "#000000",
    font: faceOf(marks, ph, theme),
    kind: "text",
    lineHeight: ((spread ?? PART) / PART) * LINE,
    own: shown !== "decor",
    paragraphs: shownLines,
    role: ph?.type ?? null,
    rotation: source.rotation,
    size,
    spacing: (first(marks, (one) => num(one, "spc")) ?? 0) / 100 / size,
    valign: VALIGNS[first(boxes, (one) => attr(one, "anchor")) ?? ""] ?? "top",
  };
};
