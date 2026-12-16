import {
  MAX_SIDE_TEXT,
  type SideValues,
  STATIONERY_SIDES,
  type Stationery,
  type StationeryKind,
} from "../../../config/clientBrand";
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
import { PRINT_PARAMS } from "../../boards/studio/layouts/printParams";
import { svgToPngBlob } from "../../boards/studio/render";
import type {
  RenderContext,
  StudioParam,
  StudioValues,
} from "../../boards/studio/types";
import type { BrandKit } from "../../services/brandKitService";
import { themeFor } from "../brandGuide/guidePages";

/**
 * Business cards and letterheads a client fills in, drawn by the Studio's own
 * print layouts (studio/layouts/printLayouts.ts). The brand's colors, type
 * and logo stay the brand's: only the words and the arrangement are theirs.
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

/** The contact lines and arrangement a side has; never its colors. */
export const optionsFor = (side: string, values: SideValues): StudioParam[] => {
  const all = { ...defaults, ...values, layout: side };
  return PRINT_PARAMS.filter(
    (p) => p.type !== "color" && (!p.when || p.when(all))
  );
};

const defaults: StudioValues = Object.fromEntries(
  brandLayoutsTool.params.map((p) => [p.key, "default" in p ? p.default : null])
);

/** A side's setting as it stands: theirs, or the layout's own. */
export const settingOf = (values: SideValues, param: StudioParam) =>
  values[param.key] ?? ("default" in param ? param.default : "");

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
  theme: themeFor(kit),
});

export const brandOf = (kit: BrandKit) => ({
  copy: brandCopyOf(kit),
  palette: kit.resolvedDoc.palette
    .map((p) => p.value)
    .filter((value) => HEX6.test(value)),
});

/** The brand's logo for a side, or null when the kit has none. */
export const logoFor = (
  kit: BrandKit,
  copy: BrandCopy,
  side: string
): string | null =>
  brandLayoutsTool.brandImage?.(drawValues(kit, side, {}), copy) ?? null;

export const contextFor = (
  side: string,
  kitBrand: ReturnType<typeof brandOf>,
  image: HTMLImageElement | null
): RenderContext => {
  const { h, w } = SIDES[side] ?? { h: 600, w: 1050 };
  return {
    brand: kitBrand.copy,
    height: h,
    image,
    palette: kitBrand.palette,
    width: w,
  };
};

/** A new card or letterhead: nothing typed, so it shows the brand's words. */
export const blankStationery = (
  kind: StationeryKind
): Omit<Stationery, "id" | "updatedAt"> => ({
  kind,
  name: "",
  sides: Object.fromEntries(STATIONERY_SIDES[kind].map((id) => [id, {}])),
});

/** Longest a field may be: a letter's text, or one line. */
export const maxLengthOf = (long?: boolean): number =>
  long ? MAX_SIDE_TEXT : 80;

/** A side as SVG, its faces waited for: until one loads its words are missing. */
export const sideSvg = async (
  kit: BrandKit,
  side: string,
  values: SideValues,
  image: HTMLImageElement | null
): Promise<string> => {
  const kitBrand = brandOf(kit);
  const drawn = drawValues(kit, side, values);
  await layoutFontsReady(drawn, kitBrand.copy);
  return brandLayoutsTool.render(drawn, contextFor(side, kitBrand, image));
};

export const sidePng = async (svg: string, side: string): Promise<Blob> => {
  const { h, w } = SIDES[side] ?? { h: 600, w: 1050 };
  return await svgToPngBlob(svg, w, h);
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
