import { jpegPage, type PdfPage, slidesPdf } from "../../boards/io/slidesPdf";
import {
  type BrandCopy,
  brandCopyOf,
} from "../../boards/studio/layouts/brandCopy";
import { brandLayoutsTool } from "../../boards/studio/layouts/brandLayouts";
import { layoutFontsReady } from "../../boards/studio/layouts/layoutTool";
import {
  CARD_BACK,
  CARD_FRONT,
  LETTERHEAD,
} from "../../boards/studio/layouts/printLayouts";
import {
  LETTER_PERSON_WORDS,
  personFacesReady,
} from "../../boards/studio/layouts/printLetterPerson";
import { richFacesReady } from "../../boards/studio/layouts/printLetterRich";
import { PRINT_PARAMS } from "../../boards/studio/layouts/printParams";
import { pictureUrlsOf } from "../../boards/studio/layouts/printPictures";
import { renderPicked } from "../../boards/studio/layouts/renderPicked";
import { svgToPngBlob } from "../../boards/studio/render";
import type {
  RenderContext,
  StudioParam,
  StudioSection,
  StudioValues,
} from "../../boards/studio/types";
import { loadPicture } from "../../boards/studio/useBrandPicture";
import {
  blankSides,
  CONTENT_KEYS,
  MAX_SIDE_TEXT,
  type SideValues,
  type Stationery,
  type StationeryKind,
} from "../../config/clientBrand";
import type { BrandKit } from "../../services/brandKitService";
import { themeFor } from "../brandGuide/guidePages";

/**
 * Business cards and letterheads, drawn by the Studio's own print layouts
 * (studio/layouts/printLayouts.ts). The studio designs one with every setting
 * those have; a client puts their own words in it, and changes nothing else.
 */

const DPI = 300;
const POINTS = 72;
const HEX6 = /^#[\da-f]{6}$/i;

/** Each side, in pixels at 300 dpi. */
export const SIDES: Record<string, { h: number; label: string; w: number }> = {
  [CARD_BACK]: { h: 600, label: "Back", w: 1050 },
  [CARD_FRONT]: { h: 600, label: "Front", w: 1050 },
  [LETTERHEAD]: { h: 3300, label: "Letter", w: 2550 },
};

export const KIND_LABELS: Record<StationeryKind, string> = {
  card: "Business card",
  letterhead: "Letterhead",
};

/** A line of words, under the name a client knows it by. */
interface Line {
  key: "body" | "handle" | "headline" | "kicker";
  label: string;
  long?: boolean;
}

const LINES: Record<string, Line[]> = {
  [CARD_BACK]: [
    { key: "headline", label: "Company name" },
    { key: "body", label: "Tagline" },
    { key: "handle", label: "Website" },
  ],
  [CARD_FRONT]: [
    { key: "headline", label: "Name" },
    { key: "kicker", label: "Job title" },
    { key: "handle", label: "Website" },
  ],
  [LETTERHEAD]: [
    { key: "headline", label: "Company name" },
    { key: "handle", label: "Website" },
    { key: "kicker", label: "Letter", long: true },
  ],
};

export interface Field extends Line {
  placeholder: string;
}

const lineWords = (
  side: string,
  values: StudioValues,
  brand: BrandCopy | null
) => brandLayoutsTool.shownWords?.({ ...values, layout: side }, brand) ?? {};

/** What a side's words are, each with what shows while it is empty. */
export const linesFor = (side: string, brand: BrandCopy): Field[] => {
  const empty = lineWords(side, {}, brand);
  return (LINES[side] ?? []).map((line) => ({
    ...line,
    placeholder: line.long
      ? "Leave empty for a blank sheet"
      : (empty[line.key] ?? ""),
  }));
};

/** The contact lines a side has, which are words as the others are. */
export const contactFor = (side: string, values: SideValues): StudioParam[] => {
  const all = { ...defaults, ...values, layout: side };
  return [...LETTER_PERSON_WORDS, ...PRINT_PARAMS].filter(
    (p) => p.type === "text" && (!p.when || p.when(all))
  );
};

/** Words, which have their own form, and settings a printed piece has no use for. */
const NOT_DESIGN = new Set<string>([
  ...CONTENT_KEYS,
  "bodyPx",
  "cardBg",
  "cta",
  "gridCols",
  "headPx",
  "layout",
  "logoCorner",
  "logoShow",
  "photoSize",
  "photos",
  "picGap",
  "picture",
  "smallPx",
  "textAlign",
  "textPos",
  "buttonColor",
  "buttonInkColor",
]);

/** Every setting for how a piece looks, by the section it is listed in. */
export const DESIGN_PARAMS: StudioParam[] = brandLayoutsTool.params.filter(
  (p) =>
    !NOT_DESIGN.has(p.key) &&
    p.section !== "style" &&
    // The corner logo of a social post shares its key with a card's logo.
    !(p.key === "logoSize" && p.section === "layout")
);

const SECTION_ORDER = [
  "type",
  "colors",
  "letter-head",
  "print-logo",
  "print-picture1",
  "print-picture2",
  "print-picture3",
  "print-name",
  "print-title",
  "print-tagline",
  "print-contact",
  "print-person",
  "print-letter",
  "letter-side",
  "letter-foot",
  "print",
  "layout",
  "decor",
];

/** The sections, each once, in the order a piece is worked through. */
export const DESIGN_SECTIONS: StudioSection[] = SECTION_ORDER.flatMap((id) => {
  const found = brandLayoutsTool.sections?.find((s) => s.id === id);
  if (!found) {
    return [];
  }
  const { blurb: _blurb, ...section } = found;
  return [{ ...section, open: id === "type" || id === "colors" }];
});

/** The setting that holds the logo picked for a side (a kit logo's address). */
export const LOGO_KEY = "logoUrl";
/** The setting that holds the Studio picture behind a side. */
export const BACKGROUND_KEY = "cardBg";

const defaults: StudioValues = Object.fromEntries(
  brandLayoutsTool.params.map((p) => [p.key, "default" in p ? p.default : null])
);

/** A side's settings as the layout draws them. */
export const drawValues = (
  kit: BrandKit,
  side: string,
  values: SideValues
): StudioValues => ({
  ...defaults,
  ...values,
  // An empty letter is a blank sheet, not the layout's sample letter: a space
  // is how the layouts are told to leave a line out.
  ...(side === LETTERHEAD && !String(values.kicker || "").trim()
    ? { kicker: " " }
    : {}),
  layout: side,
  theme: values.theme || themeFor(kit),
});

export const brandOf = (kit: BrandKit) => ({
  copy: brandCopyOf(kit),
  palette: kit.resolvedDoc.palette
    .map((p) => p.value)
    .filter((value) => HEX6.test(value)),
});

/**
 * The logo for a side: the one picked for it, even if it has left the kit;
 * else the kit's own for that ground. Null when the kit has none.
 */
export const logoFor = (
  kit: BrandKit,
  copy: BrandCopy,
  side: string,
  values: SideValues
): string | null => {
  const picked = values[LOGO_KEY];
  return (
    (typeof picked === "string" && picked.trim() ? picked : null) ??
    brandLayoutsTool.brandImage?.(drawValues(kit, side, values), copy) ??
    null
  );
};

export const contextFor = (
  side: string,
  kitBrand: ReturnType<typeof brandOf>,
  image: HTMLImageElement | null,
  /** The pictures placed on the side (printPictures.ts), in order. */
  images: (HTMLImageElement | null)[] = []
): RenderContext => {
  const { h, w } = SIDES[side] ?? { h: 600, w: 1050 };
  return {
    brand: kitBrand.copy,
    height: h,
    image,
    images,
    palette: kitBrand.palette,
    renderTool: (id, picked, at) =>
      renderPicked(id, picked, at, {
        brand: kitBrand.copy,
        brandPalette: kitBrand.palette,
        self: brandLayoutsTool.id,
      }),
    width: w,
  };
};

/**
 * A new card or letterhead: nothing typed, so it shows the brand's words,
 * and a wide logo drawn at its own shape.
 */
export const blankStationery = (
  kind: StationeryKind
): Omit<Stationery, "id" | "updatedAt"> => ({
  design: false,
  kind,
  name: "",
  sides: blankSides(kind),
});

/** Longest a field may be: a letter's text, or one line. */
export const maxLengthOf = (long?: boolean): number =>
  long ? MAX_SIDE_TEXT : 80;

/** The pictures placed on a side, decoded; null where one is missing. */
export const loadSidePictures = async (
  values: SideValues
): Promise<(HTMLImageElement | null)[]> =>
  await Promise.all(
    pictureUrlsOf(values).map((url) =>
      url ? loadPicture(url).catch(() => null) : Promise.resolve(null)
    )
  );

/** Lets go of pictures decoded for one drawing. */
export const releasePictures = (images: (HTMLImageElement | null)[]) => {
  for (const image of images) {
    if (image) {
      URL.revokeObjectURL(image.src);
    }
  }
};

/** A side as SVG, its faces waited for: until one loads its words are missing. */
export const sideSvg = async (
  kit: BrandKit,
  side: string,
  values: SideValues
): Promise<string> => {
  const kitBrand = brandOf(kit);
  // Each side has its own logo, so it is fetched with the side.
  const logo = logoFor(kit, kitBrand.copy, side, values);
  const image = logo ? await loadPicture(logo).catch(() => null) : null;
  const drawn = drawValues(kit, side, values);
  await layoutFontsReady(drawn, kitBrand.copy);
  await richFacesReady(drawn, kitBrand.copy.bodyFont ?? undefined);
  await personFacesReady(drawn, kitBrand.copy);
  const placed = await loadSidePictures(values);
  const svg = brandLayoutsTool.render(
    drawn,
    contextFor(side, kitBrand, image, placed)
  );
  releasePictures([image, ...placed]);
  return svg;
};

export const sidePng = async (svg: string, side: string): Promise<Blob> => {
  const { h, w } = SIDES[side] ?? { h: 600, w: 1050 };
  return await svgToPngBlob(svg, w, h);
};

/**
 * The sides as one vector PDF, through the print server (admin only: the
 * Mac sync). The sides share one size, so they share one sheet.
 */
export const sidesVectorPdf = async (
  sides: { side: string; svg: string }[]
): Promise<{ blob: Blob; heightIn: number; widthIn: number }> => {
  const { h, w } = SIDES[sides[0]?.side ?? ""] ?? { h: 600, w: 1050 };
  const size = { heightIn: h / DPI, widthIn: w / DPI };
  const { exportSvgPagesPdf } = await import(
    "../../boards/creative/exportPrint"
  );
  const blob = await exportSvgPagesPdf(
    sides.map(({ svg }) => svg),
    size
  );
  return { blob, ...size };
};

/** The sides as one PDF, a page each, at the size they print. */
export const sidesPdf = async (
  sides: { side: string; svg: string }[]
): Promise<Blob> => {
  const pages: PdfPage[] = [];
  for (const { side, svg } of sides) {
    const { h, w } = SIDES[side] ?? { h: 600, w: 1050 };
    // biome-ignore lint/performance/noAwaitInLoops: one full canvas at a time, for memory
    const page = await jpegPage(await sidePng(svg, side));
    pages.push({
      ...page,
      size: { height: (h / DPI) * POINTS, width: (w / DPI) * POINTS },
    });
  }
  return slidesPdf(pages);
};
