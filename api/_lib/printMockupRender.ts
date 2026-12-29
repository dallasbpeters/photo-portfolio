import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { head, put } from "@vercel/blob";
import sharp, { type Sharp } from "sharp";
import {
  hexToRgb,
  type Pixels,
  shade,
  upscaleUv,
} from "../../boards/canvas/mockupShade.js";
import type { MockupTemplateManifest } from "../../boards/canvas/mockupTemplate.js";
import type { PrintFile } from "../../config/printers.js";
import {
  closestTemplate,
  MOCKUP_TEMPLATES,
  type MockupPlan,
  type MockupSide,
} from "../../config/printMockupPlan.js";
import { trimRect } from "../../config/printTrim.js";
import { blobToken } from "./blobToken.js";

/**
 * Print mockups drawn on the server, so a client's print page opens on
 * finished pictures (config/printMockupPlan.ts). The same baked templates
 * and the same per-pixel math as the browser (boards/canvas/mockupShade.ts);
 * the PDF is drawn by MuPDF and the pictures read and written by sharp.
 */

/** Pixels across a page's longer side: more than a mockup shows of it. */
const LONG_SIDE = 2400;
/** The cover is sampled at this width, so the bilinear lookup has detail. */
const COVER_SIZE = 2400;
/**
 * The templates are drawn this many times their photograph's size. The
 * photographs are 2250 px wide, so a poster on one is only ~550 px: shown
 * on a product page it was blurry. Light and shadow scale up well; the
 * design is then drawn at the larger size.
 */
const SCALE = 2;
/** Width of a finished mockup, in pixels: sharp on a large, dense screen. */
const OUTPUT_WIDTH = 2400;
/** How far a design's shape may be from the template's and still stretch. */
const STRETCH_TOLERANCE = 0.08;
/** What shows beside a card's design, and on a stack's other cards. */
const PAPER = "#ffffff";

const pixelsOf = async (
  input: Sharp,
  size?: { height: number; width: number }
): Promise<Pixels> => {
  const sized = size
    ? input.resize(size.width, size.height, { fit: "fill" })
    : input;
  const { data, info } = await sized
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return {
    data: new Uint8ClampedArray(data.buffer, data.byteOffset, data.length),
    height: info.height,
    width: info.width,
  };
};

// ---- Templates ---------------------------------------------------------

/** A template's file, from the deploy's own copy of public/, else the site. */
const templateFile = async (id: string, name: string): Promise<Buffer> => {
  try {
    return await readFile(join(process.cwd(), "public", "mockups", id, name));
  } catch (missing) {
    const host =
      process.env.VERCEL_PROJECT_PRODUCTION_URL ?? "www.dallaspeters.com";
    const res = await fetch(`https://${host}/mockups/${id}/${name}`);
    if (!res.ok) {
      throw new Error(`Mockup template missing: ${id}/${name}`, {
        cause: missing,
      });
    }
    return Buffer.from(await res.arrayBuffer());
  }
};

interface ServerTemplate {
  a: Pixels;
  b: Pixels;
  k: Pixels | null;
  manifest: MockupTemplateManifest;
  uv: Pixels;
  uvb: Pixels | null;
}

const manifests = new Map<string, Promise<MockupTemplateManifest>>();
const templates = new Map<string, Promise<ServerTemplate>>();

const manifestOf = (id: string): Promise<MockupTemplateManifest> => {
  let known = manifests.get(id);
  if (!known) {
    known = templateFile(id, "template.json").then(
      (raw) => JSON.parse(raw.toString("utf8")) as MockupTemplateManifest
    );
    manifests.set(id, known);
    known.catch(() => manifests.delete(id));
  }
  return known;
};

const templateOf = (id: string): Promise<ServerTemplate> => {
  let known = templates.get(id);
  if (!known) {
    known = (async () => {
      const own = await manifestOf(id);
      const size = { height: own.height, width: own.width };
      const big = {
        height: Math.round(own.height * SCALE),
        width: Math.round(own.width * SCALE),
      };
      const read = async (name: string) =>
        pixelsOf(sharp(await templateFile(id, name)), big);
      const map = async (name: string) =>
        upscaleUv(
          await pixelsOf(sharp(await templateFile(id, name)), size),
          SCALE
        );
      const [a, b, uv, k, uvb] = await Promise.all([
        read("a.jpg"),
        read("b.jpg"),
        map("uv.png"),
        own.back ? read("k.jpg") : null,
        own.back ? map("uvb.png") : null,
      ]);
      const manifest: MockupTemplateManifest = {
        ...own,
        crop: {
          height: Math.round(own.crop.height * SCALE),
          width: Math.round(own.crop.width * SCALE),
          x: Math.round(own.crop.x * SCALE),
          y: Math.round(own.crop.y * SCALE),
        },
        height: big.height,
        width: big.width,
      };
      return { a, b, k, manifest, uv, uvb };
    })();
    templates.set(id, known);
    known.catch(() => templates.delete(id));
  }
  return known;
};

// ---- Pages -------------------------------------------------------------

const pdfs = new Map<string, Promise<Uint8Array>>();

const pdfBytes = (file: PrintFile): Promise<Uint8Array> => {
  const key = `${file.url}|${file.updatedAt}`;
  let known = pdfs.get(key);
  if (!known) {
    known = fetch(file.url).then(async (res) => {
      if (!res.ok) {
        throw new Error(`Could not read the print file ${file.name}`);
      }
      return new Uint8Array(await res.arrayBuffer());
    });
    pdfs.set(key, known);
    known.catch(() => pdfs.delete(key));
  }
  return known;
};

/** One page of a print file, cut to its trim, as a PNG. */
export const pagePicture = async (side: MockupSide): Promise<Buffer> => {
  const mupdf = await import("mupdf");
  const doc = mupdf.Document.openDocument(
    await pdfBytes(side.file),
    "application/pdf"
  );
  try {
    const index = Math.min(side.page, doc.countPages()) - 1;
    const page = doc.loadPage(Math.max(0, index));
    const [x0, y0, x1, y1] = page.getBounds();
    const trim = trimRect({ height: y1 - y0, width: x1 - x0 }, side.file);
    const scale = LONG_SIDE / Math.max(trim.width, trim.height);
    const pixmap = page.toPixmap(
      mupdf.Matrix.scale(scale, scale),
      mupdf.ColorSpace.DeviceRGB,
      false,
      true
    );
    const png = Buffer.from(pixmap.asPNG());
    const fullW = pixmap.getWidth();
    const fullH = pixmap.getHeight();
    pixmap.destroy();
    page.destroy();
    const left = Math.max(0, Math.round(trim.left * scale));
    const top = Math.max(0, Math.round(trim.top * scale));
    const width = Math.min(fullW - left, Math.round(trim.width * scale));
    const height = Math.min(fullH - top, Math.round(trim.height * scale));
    return await sharp(png)
      .extract({ height, left, top, width })
      .png()
      .toBuffer();
  } finally {
    doc.destroy();
  }
};

// ---- Drawing -----------------------------------------------------------

/**
 * A side fitted to the template's card: turned a quarter when it lies the
 * other way, stretched when near its shape, else shown whole on paper.
 */
const coverOf = async (
  picture: Buffer,
  coverAspect: number
): Promise<Pixels> => {
  const meta = await sharp(picture).metadata();
  const wide = (meta.width ?? 1) >= (meta.height ?? 1);
  const landscape = coverAspect >= 1;
  const turned = wide === landscape;
  const upright = turned
    ? sharp(picture)
    : sharp(await sharp(picture).rotate(90).png().toBuffer());
  const w0 = turned ? (meta.width ?? 1) : (meta.height ?? 1);
  const h0 = turned ? (meta.height ?? 1) : (meta.width ?? 1);
  const width = COVER_SIZE;
  const height = Math.round(COVER_SIZE / coverAspect);
  const own = w0 / h0;
  const near = Math.abs(own - coverAspect) / coverAspect <= STRETCH_TOLERANCE;
  if (near) {
    return pixelsOf(upright.resize(width, height, { fit: "fill" }));
  }
  // Too far from the card's shape to stretch: shown whole, and the bands
  // beside it carry on the design's own edge, so a card with a dark top
  // reads as a dark top rather than a strip of grey paper.
  const inside = await upright
    .resize(width, height, { fit: "inside" })
    .png()
    .toBuffer({ resolveWithObject: true });
  const padX = width - inside.info.width;
  const padY = height - inside.info.height;
  return pixelsOf(
    sharp(inside.data).extend({
      bottom: padY - Math.floor(padY / 2),
      extendWith: "copy",
      left: Math.floor(padX / 2),
      right: padX - Math.floor(padX / 2),
      top: Math.floor(padY / 2),
    })
  );
};

/** The mockup as a JPEG, drawn from the plan's sides. */
export const drawMockup = async (plan: MockupPlan): Promise<Buffer> => {
  const ids = MOCKUP_TEMPLATES[plan.kind];
  const [front, back] = plan.sides;
  if (!front) {
    throw new Error("A mockup needs a design");
  }
  const frontPicture = await pagePicture(front);
  const size = await sharp(frontPicture).metadata();
  const aspects = await Promise.all(
    ids.map(async (id) => (await manifestOf(id)).coverAspect)
  );
  const pick = closestTemplate(aspects, size.width ?? 0, size.height ?? 0);
  const t = await templateOf(ids[pick] ?? ids[0] ?? "print-poster");
  const { coverAspect, crop, height, width } = t.manifest;
  const cover = await coverOf(frontPicture, coverAspect);
  // With no back of its own, the back shows the front again: two stacks of
  // the same card, not one card and a blank.
  const other =
    back && t.k ? await coverOf(await pagePicture(back), coverAspect) : cover;
  const shaded = shade(
    {
      a: t.a.data,
      b: t.b.data,
      back: t.k && t.uvb ? { k: t.k.data, src: other, uvb: t.uvb.data } : null,
      books: null,
      covers: [cover],
      exact: true,
      spine: null,
      spineColor: hexToRgb(PAPER),
      uv: t.uv.data,
    },
    width,
    height
  );
  const outputWidth = Math.min(OUTPUT_WIDTH, crop.width);
  return await sharp(Buffer.from(shaded.buffer), {
    raw: { channels: 4, height, width },
  })
    .extract({
      height: crop.height,
      left: crop.x,
      top: crop.y,
      width: crop.width,
    })
    .resize(outputWidth)
    .jpeg({ mozjpeg: true, quality: 86 })
    .toBuffer();
};

/** Whether the plan's picture is already kept. */
export const mockupKept = async (plan: MockupPlan): Promise<boolean> => {
  try {
    await head(plan.url, { token: blobToken() });
    return true;
  } catch {
    return false;
  }
};

/** Draws the plan's mockup and keeps it at its fixed address. */
export const keepMockup = async (plan: MockupPlan): Promise<string> => {
  const jpeg = await drawMockup(plan);
  const blob = await put(plan.path, jpeg, {
    access: "public",
    addRandomSuffix: false,
    allowOverwrite: true,
    cacheControlMaxAge: 31_536_000,
    contentType: "image/jpeg",
    token: blobToken(),
  });
  return blob.url;
};
