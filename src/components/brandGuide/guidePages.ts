import { type PdfPage, slidesPdf } from "../../boards/io/slidesPdf";
import { brandCopyOf } from "../../boards/studio/layouts/brandCopy";
import { brandLayoutsTool } from "../../boards/studio/layouts/brandLayouts";
import {
  GUIDE_LAYOUTS,
  guideLayoutsTool,
} from "../../boards/studio/layouts/guideLayouts";
import { contrast } from "../../boards/studio/layouts/layoutKit";
import { layoutFontsReady } from "../../boards/studio/layouts/layoutTool";
import {
  CARD_BACK,
  CARD_FRONT,
  LETTERHEAD,
} from "../../boards/studio/layouts/printLayouts";
import type { ImageTool, StudioValues } from "../../boards/studio/types";
import type { BrandKit } from "../../services/brandKitService";

/**
 * The brand guide's pages, drawn from a kit by the Studio's layouts: the
 * guideline pages (Brand Guidelines), and the print files (the business card
 * front and back, the letterhead, from Brand Layouts) at their paper sizes.
 * And all of them as one PDF, a page each, the print files at print size.
 */

/** A guideline page, in pixels; printed at 96 dpi, 16 2/3 × 9 3/8 in. */
export const PAGE = { h: 900, w: 1600 };
const POINTS = 72;

const HEX6 = /^#[\da-f]{6}$/i;
const BACKGROUND = /background|ground|canvas/i;

export interface GuidePage {
  id: string;
  label: string;
  /** Its printed size in points. */
  pt: { h: number; w: number };
  /** Pixels it is drawn at. */
  px: { h: number; w: number };
  svg: string;
  url: string;
}

/** Each setting at its default, as the Studio starts a tool. */
const defaultsOf = (tool: ImageTool): StudioValues =>
  Object.fromEntries(
    tool.params.map((p) => [p.key, "default" in p ? p.default : null])
  );

/** Dark when the kit's background colour is darker than mid. */
export const themeFor = (kit: BrandKit): "dark" | "light" => {
  const ground = kit.resolvedDoc.palette.find((p) =>
    BACKGROUND.test(`${p.role} ${p.name}`)
  )?.value;
  if (!(ground && HEX6.test(ground))) {
    return "light";
  }
  return contrast(ground, "#ffffff") > contrast(ground, "#000000")
    ? "dark"
    : "light";
};

const pictures = new Map<string, Promise<HTMLImageElement | null>>();

/** A picture decoded for drawing; null if it can't be read (CORS, gone). */
const picture = (url: string | null) => {
  if (!url) {
    return Promise.resolve(null);
  }
  const had = pictures.get(url);
  if (had) {
    return had;
  }
  const loading = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
  pictures.set(url, loading);
  return loading;
};

const PRINT = [
  {
    h: 600,
    id: CARD_FRONT,
    inches: [3.5, 2],
    label: "Business card, front",
    w: 1050,
  },
  {
    h: 600,
    id: CARD_BACK,
    inches: [3.5, 2],
    label: "Business card, back",
    w: 1050,
  },
  {
    h: 3300,
    id: LETTERHEAD,
    inches: [8.5, 11],
    label: "Letterhead, Letter",
    w: 2550,
  },
] as const;

export const drawGuide = async (
  kit: BrandKit
): Promise<{ pages: GuidePage[]; print: GuidePage[] }> => {
  const brand = brandCopyOf(kit);
  const palette = kit.resolvedDoc.palette
    .map((p) => p.value)
    .filter((v) => HEX6.test(v));
  const theme = themeFor(kit);
  const draw = async (
    tool: ImageTool,
    id: string,
    label: string,
    px: { h: number; w: number },
    pt: { h: number; w: number }
  ): Promise<GuidePage> => {
    // A card is a person's: its name and title start as places to fill.
    const person: StudioValues =
      id === CARD_FRONT ? { headline: "Your Name", kicker: "Title" } : {};
    const values = { ...defaultsOf(tool), layout: id, theme, ...person };
    const image = await picture(tool.brandImage?.(values, brand) ?? null);
    const svg = tool.render(values, {
      brand,
      height: px.h,
      image,
      palette,
      width: px.w,
    });
    return {
      id,
      label,
      pt,
      px,
      svg,
      url: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
    };
  };
  await layoutFontsReady({ ...defaultsOf(guideLayoutsTool), theme }, brand);
  const pagePt = { h: PAGE.h * 0.75, w: PAGE.w * 0.75 };
  const [pages, print] = await Promise.all([
    Promise.all(
      GUIDE_LAYOUTS.map((l) =>
        draw(guideLayoutsTool, l.id, l.label, PAGE, pagePt)
      )
    ),
    Promise.all(
      PRINT.map((p) =>
        draw(brandLayoutsTool, p.id, p.label, p, {
          h: p.inches[1] * POINTS,
          w: p.inches[0] * POINTS,
        })
      )
    ),
  ]);
  return { pages, print };
};

/** A page's SVG drawn on a canvas at `scale` × its pixels, as a JPEG. */
const rasterised = async (page: GuidePage, scale: number): Promise<PdfPage> => {
  const img = new Image();
  img.src = page.url;
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(page.px.w * scale);
  canvas.height = Math.round(page.px.h * scale);
  const g = canvas.getContext("2d");
  if (!g) {
    throw new Error("This browser can't draw the pages");
  }
  g.fillStyle = "#fff";
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.drawImage(img, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.92)
  );
  if (!blob) {
    throw new Error(`${page.label} couldn't be encoded`);
  }
  return {
    height: canvas.height,
    jpeg: new Uint8Array(await blob.arrayBuffer()),
    size: { height: page.pt.h, width: page.pt.w },
    width: canvas.width,
  };
};

/**
 * Every page as one PDF: the guideline pages at twice their pixels, then the
 * print files at their own 300 dpi, each at its paper size.
 */
export const guidePdf = async (
  pages: GuidePage[],
  print: GuidePage[]
): Promise<Blob> => {
  const out: PdfPage[] = [];
  for (const page of pages) {
    // biome-ignore lint/performance/noAwaitInLoops: one full canvas at a time, for memory
    out.push(await rasterised(page, 2));
  }
  for (const page of print) {
    // biome-ignore lint/performance/noAwaitInLoops: one full canvas at a time, for memory
    out.push(await rasterised(page, 1));
  }
  return slidesPdf(out);
};
