import { newItemId } from "../../boards/io/newItemId";
import type { StudioComposition } from "../../boards/studio/composition";
import type { TypefaceEntry } from "../../config/brandKit";
import { MAX_FONT_SIZE, MIN_FONT_SIZE } from "../../config/canvas";
import type { StationeryKind } from "../../config/clientBrand";
import { isFontFamilyName } from "../../config/fontRef";
import type { BoardItem } from "../../types";
import { BLANK_ITEM } from "../admin/boardEditor/placement";

/**
 * A business card or letterhead made somewhere else, brought in as a PDF.
 * Each page is read into an SVG (MuPDF, in the browser), then cut into the
 * board's own layers: each line of words a text layer, so it can be edited
 * on the canvas; everything between the words (shapes, pictures, a logo) an
 * SVG layer, in its place in the stack, which the SVG editor can open.
 */

/** 300 dots an inch, from the PDF's 72 points: the size cards are designed at. */
export const PDF_SCALE = 300 / 72;

/** More pages than a card or a letterhead has are left out. */
const MAX_PAGES = 4;

/** What a text layer is set a hair wider than the words, to not wrap anew. */
const TEXT_ROOM = 1.08;

/** A page as MuPDF draws it. Sizes in points. */
export interface PdfPage {
  height: number;
  svg: string;
  width: number;
}

type MuPdf = typeof import("mupdf");

/**
 * Print PDFs (Canva's among them) hold photos as CMYK JPEGs. The SVG writer
 * copies a JPEG as it is, and a browser draws a CMYK one with its colours
 * inverted: a blue sky came out near black. Each four-colour picture is
 * decoded by MuPDF, which reads it right, and put back as RGB, its
 * transparency kept, before the pages are written.
 */
export const rgbPictures = (
  mupdf: MuPdf,
  doc: InstanceType<MuPdf["Document"]>
) => {
  const pdf = doc.asPDF();
  if (!pdf) {
    return;
  }
  const swapped = new Map<number, ReturnType<typeof pdf.addImage>>();
  const count = pdf.countObjects();
  for (let n = 1; n < count; n += 1) {
    const ref = pdf.newIndirect(n);
    if (!ref.isStream() || ref.get("Subtype").toString() !== "/Image") {
      continue;
    }
    const image = pdf.loadImage(ref);
    if (image.getImageMask() || image.getNumberOfComponents() < 4) {
      continue;
    }
    const rgb = image
      .toPixmap()
      .convertToColorSpace(mupdf.ColorSpace.DeviceRGB, false);
    const mask = image.getMask();
    swapped.set(
      n,
      pdf.addImage(mask ? new mupdf.Image(rgb, mask) : new mupdf.Image(rgb))
    );
  }
  if (!swapped.size) {
    return;
  }
  // Every page and form that names one of them names the RGB one instead.
  for (let n = 1; n < count; n += 1) {
    const ref = pdf.newIndirect(n);
    if (!(ref.isDictionary() || ref.isStream())) {
      continue;
    }
    const resources = ref.get("Resources");
    const pictures = resources.isDictionary()
      ? resources.get("XObject")
      : resources;
    if (!pictures.isDictionary()) {
      continue;
    }
    pictures.forEach((value, key) => {
      const rgb = value.isIndirect() ? swapped.get(value.asIndirect()) : null;
      if (rgb) {
        pictures.put(key, rgb);
      }
    });
  }
};

/** Every page of the PDF as an SVG, its words kept as words. */
export const readPdf = async (
  data: ArrayBuffer,
  maxPages = MAX_PAGES
): Promise<PdfPage[]> => {
  const mupdf = await import("mupdf");
  const doc = mupdf.Document.openDocument(
    new Uint8Array(data),
    "application/pdf"
  );
  try {
    rgbPictures(mupdf, doc);
    const pages: PdfPage[] = [];
    const count = Math.min(doc.countPages(), Math.max(1, maxPages));
    for (let i = 0; i < count; i += 1) {
      const page = doc.loadPage(i);
      const bounds = page.getBounds();
      const buffer = new mupdf.Buffer();
      const writer = new mupdf.DocumentWriter(
        buffer,
        "svg",
        "text=text,no-reuse-images"
      );
      const device = writer.beginPage(bounds);
      page.run(device, mupdf.Matrix.identity);
      writer.endPage();
      writer.close();
      pages.push({
        height: bounds[3] - bounds[1],
        svg: buffer.asString(),
        width: bounds[2] - bounds[0],
      });
      buffer.destroy();
      page.destroy();
    }
    return pages;
  } finally {
    doc.destroy();
  }
};

/**
 * A card or a letterhead, by the page's shape: a letter or A4 sheet is near
 * square beside a card, which is half again as long as it is high or more.
 */
export const kindOfPage = (page: PdfPage): StationeryKind => {
  const long = Math.max(page.width, page.height);
  const short = Math.max(1, Math.min(page.width, page.height));
  return long / short < 1.5 ? "letterhead" : "card";
};

/** One line of words on a page, in the page's own units. */
export interface PdfText {
  color: string;
  family: string;
  italic: boolean;
  kind: "text";
  /** The words' size. */
  size: number;
  text: string;
  weight: number;
  width: number;
  /** Where the line starts, on its baseline. */
  x: number;
  y: number;
}

/** Drawing between the words: a whole SVG document, the page's size. */
export interface PdfDrawing {
  kind: "svg";
  svg: string;
}

export type PdfPart = PdfDrawing | PdfText;

const MATRIX = /matrix\(([^)]+)\)/;
const NUMBERS = /[\s,]+/;
const SUBSET = /^[A-Z]{6}\+/;
const STYLE_WORDS =
  /[-,\s]?(bold|semibold|demibold|black|heavy|light|thin|medium|regular|italic|oblique|book|mt|ps)$/i;
const SPACES = /[\s_-]+/g;
const CAMEL = /([a-z])([A-Z])/g;

/** The six numbers of an SVG transform; plain when it has none. */
const matrixOf = (el: Element): number[] => {
  const found = MATRIX.exec(el.getAttribute("transform") ?? "");
  const n = found?.[1]?.trim().split(NUMBERS).map(Number) ?? [];
  return n.length === 6 && n.every(Number.isFinite) ? n : [1, 0, 0, 1, 0, 0];
};

const weightOf = (value: string | null): number => {
  if (!value || value === "normal") {
    return 400;
  }
  if (value === "bold") {
    return 700;
  }
  const n = Number(value);
  return Number.isFinite(n) ? n : 400;
};

const numbersOf = (value: string | null): number[] =>
  (value ?? "")
    .trim()
    .split(NUMBERS)
    .filter(Boolean)
    .map(Number)
    .filter(Number.isFinite);

/**
 * The lines of words in one <text>: one for each run MuPDF wrote. Null when
 * the words are turned or slanted, which a text layer can't be: those stay
 * drawn, in the SVG.
 */
const linesOf = (el: Element): PdfText[] | null => {
  const [a = 1, b = 0, c = 0, d = 1, e = 0, f = 0] = matrixOf(el);
  if (Math.abs(b) > 1e-3 || Math.abs(c) > 1e-3 || a <= 0 || d <= 0) {
    return null;
  }
  const fontSize = Number(el.getAttribute("font-size") ?? "16") || 16;
  const runs = el.querySelectorAll("tspan").length
    ? [...el.querySelectorAll("tspan")]
    : [el];
  const lines: PdfText[] = [];
  for (const run of runs) {
    const text = (run.textContent ?? "").trimEnd();
    if (!text.trim()) {
      continue;
    }
    const xs = numbersOf(run.getAttribute("x"));
    const [y = 0] = numbersOf(run.getAttribute("y"));
    const first = xs[0] ?? 0;
    const last = xs.at(-1) ?? first;
    // Where the last letter starts, and about one letter more.
    const across =
      xs.length > 1
        ? last - first + fontSize * 0.6
        : text.length * fontSize * 0.55;
    lines.push({
      color: el.getAttribute("fill") ?? "#000000",
      family: el.getAttribute("font-family") ?? "",
      italic: (el.getAttribute("font-style") ?? "").includes("italic"),
      kind: "text",
      size: fontSize * d,
      text: text.trimStart(),
      weight: weightOf(el.getAttribute("font-weight")),
      width: across * a,
      x: e + a * first,
      y: f + d * y,
    });
  }
  return lines;
};

/**
 * The page in the order it is drawn: words as lines, the rest gathered into
 * drawings between them, so each layer sits where it was in the stack.
 */
export const pageParts = (svg: string): PdfPart[] => {
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  const root = doc.documentElement;
  if (root.localName !== "svg" || doc.querySelector("parsererror")) {
    return [];
  }
  const head = [...root.attributes]
    .map((attr) => `${attr.name}="${attr.value.replace(/"/g, "&quot;")}"`)
    .join(" ");
  // Clip paths, masks and the like, which any piece may point to.
  const defs = [...root.children]
    .filter((el) => el.localName === "defs")
    .map((el) => el.outerHTML)
    .join("");
  const parts: PdfPart[] = [];
  let drawn = "";
  const flush = () => {
    if (drawn.trim()) {
      parts.push({ kind: "svg", svg: `<svg ${head}>${defs}${drawn}</svg>` });
    }
    drawn = "";
  };
  const walk = (el: Element) => {
    if (el.localName === "defs" || el.localName === "title") {
      return;
    }
    if (el.localName === "text") {
      const lines = linesOf(el);
      if (lines) {
        flush();
        parts.push(...lines);
        return;
      }
      drawn += el.outerHTML;
      return;
    }
    // A plain group with words in it is opened, so its words come out.
    const plainGroup =
      el.localName === "g" &&
      !el.hasAttribute("transform") &&
      !el.hasAttribute("clip-path") &&
      !el.hasAttribute("mask") &&
      !el.hasAttribute("opacity") &&
      !el.hasAttribute("style");
    if (plainGroup && el.querySelector("text")) {
      for (const child of el.children) {
        walk(child);
      }
      return;
    }
    drawn += el.outerHTML;
  };
  for (const child of root.children) {
    walk(child);
  }
  flush();
  return parts;
};

const squash = (name: string): string => name.toLowerCase().replace(SPACES, "");

/** The family a PDF names, without the subset tag and the style it adds. */
export const familyName = (raw: string): string => {
  let name = raw.replace(SUBSET, "").trim();
  for (let i = 0; i < 3 && STYLE_WORDS.test(name); i += 1) {
    name = name.replace(STYLE_WORDS, "");
  }
  // "OpenSans" to "Open Sans", as Google names it.
  return name.replace(CAMEL, "$1 $2").trim();
};

/**
 * The board's font for a PDF's family: the brand's own face of that name
 * when it has one, else that name as a Google family (which simply doesn't
 * load when Google has no such face, and the words fall back).
 */
export const fontFor = (
  raw: string,
  typefaces: readonly TypefaceEntry[]
): string | null => {
  const name = familyName(raw);
  const own = typefaces.find(
    (face) =>
      face.ref &&
      (squash(face.name) === squash(name) || squash(face.name) === squash(raw))
  );
  if (own?.ref) {
    return own.ref;
  }
  return name && isFontFamilyName(name) ? `g:${name}` : null;
};

type Item = Omit<BoardItem, "id" | "z">;

const textLayer = (
  line: PdfText,
  scale: number,
  typefaces: readonly TypefaceEntry[]
): Item => {
  const size = line.size * scale;
  return {
    ...BLANK_ITEM,
    body: line.text,
    fontSize: Math.round(
      Math.min(MAX_FONT_SIZE, Math.max(MIN_FONT_SIZE, size))
    ),
    // The top of the line is about its ascent above the baseline.
    height: Math.max(1, Math.round(size * 1.25)),
    kind: "text",
    textStyle: {
      align: "left",
      color: line.color,
      family: fontFor(line.family, typefaces),
      italic: line.italic || null,
      letterSpacing: null,
      lineHeight: 1.2,
      transform: null,
      weight: line.weight,
    },
    width: Math.max(1, Math.round(line.width * scale * TEXT_ROOM)),
    x: Math.round(line.x * scale),
    y: Math.round((line.y - line.size * 0.95) * scale),
  };
};

/**
 * One PDF page as a designed frame's layers. `upload` hosts each drawing
 * between the words, and gives back its address.
 */
export const pageComposition = async ({
  page,
  title,
  typefaces,
  upload,
}: {
  page: PdfPage;
  title: string;
  typefaces: readonly TypefaceEntry[];
  upload: (file: File) => Promise<string>;
}): Promise<StudioComposition> => {
  const width = Math.round(page.width * PDF_SCALE);
  const height = Math.round(page.height * PDF_SCALE);
  const layers = await Promise.all(
    pageParts(page.svg).map(async (part): Promise<Item> => {
      if (part.kind === "text") {
        return textLayer(part, PDF_SCALE, typefaces);
      }
      const url = await upload(
        new File([part.svg], "pdf-page.svg", { type: "image/svg+xml" })
      );
      return {
        ...BLANK_ITEM,
        height,
        imageUrl: url,
        kind: "reference",
        thumbUrl: url,
        width,
        x: 0,
        y: 0,
      };
    })
  );
  return {
    height,
    items: layers.map((item, z) => ({ ...item, id: newItemId(), z })),
    title,
    width,
  };
};
