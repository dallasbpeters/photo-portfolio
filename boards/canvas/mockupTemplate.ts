import { hexToRgb, shade } from "./mockupShade.ts";

/**
 * Drawing a cover into a baked mockup template.
 *
 * A template is three pictures and a few numbers, made once from a bought
 * Photoshop mockup by scripts/bake-mockup.py: `a` is the photograph with the
 * cover painted black, `b` is how much of the cover's color reaches each
 * pixel, and `uv` says which point of the cover lands where — the Smart
 * Object's perspective and its warp mesh, resolved to 12 bits. The finished picture is
 * then, per pixel,
 *
 *     out = a + b · cover(uv)  (+ s · spineColor, + k · back(uvb), where shown)
 *
 * which is one texture lookup and a multiply-add. All the shading the
 * mockup's author painted — the page curl, the sheen, the shadow across the
 * cover — is inside `a` and `b`, so the result is the Photoshop render, not
 * an imitation of it. The old approach here drew a box with a shader and
 * looked like a box with a shader.
 *
 * Canvas2D rather than WebGL, because the UV lookup is a per-pixel loop over
 * ImageData and at 2250×1500 that is a few tens of milliseconds — not worth a
 * GPU context, a shader and the capture rules that come with one.
 */

export interface MockupTemplateManifest {
  /** True when the template shows a back cover too (k.jpg + uvb.png). */
  back?: boolean;
  /**
   * How many separate books the template shows, when more than one. Then
   * books.png says which book each pixel belongs to (1..n, 0 for none), and
   * the render takes a cover per book.
   */
  books?: number;
  coverAspect: number;
  /** The window worth showing, in template pixels. */
  crop: { height: number; width: number; x: number; y: number };
  height: number;
  id: string;
  label: string;
  /** True when the template has a spine strip that takes a color. */
  spine: boolean;
  width: number;
}

export interface MockupTemplate extends MockupTemplateManifest {
  /** Where its files live, e.g. "/mockups/book-front". */
  base: string;
}

/** Every baked template. Add one by baking it and listing it here. */
export const MOCKUP_TEMPLATES: readonly Omit<
  MockupTemplate,
  "coverAspect" | "crop" | "height" | "spine" | "width"
>[] = [
  { base: "/mockups/book-front", id: "book-front", label: "Face up" },
  { base: "/mockups/book-tilt", id: "book-tilt", label: "Tilted" },
  { base: "/mockups/book-stack", id: "book-stack", label: "Stacked" },
  { base: "/mockups/book-open", id: "book-open", label: "Open and closed" },
  {
    base: "/mockups/book-soft-02",
    id: "book-soft-02",
    label: "Softcover, front and back",
  },
  {
    base: "/mockups/book-soft-04",
    id: "book-soft-04",
    label: "Softcover, front over back",
  },
  {
    base: "/mockups/book-soft-05",
    id: "book-soft-05",
    label: "Softcover, three in a row",
  },
];

export const isMockupTemplateId = (value: unknown): boolean =>
  MOCKUP_TEMPLATES.some((t) => t.id === value);

const loadPicture = (url: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Could not load ${url}`));
    image.src = url;
  });

const pixelsOf = (
  image: CanvasImageSource & { width: number; height: number },
  width: number,
  height: number
): ImageData => {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    throw new Error("This browser cannot read pixels back.");
  }
  ctx.drawImage(image, 0, 0, width, height);
  return ctx.getImageData(0, 0, width, height);
};

/** Loaded once per template per session; the files never change. */
const loaded = new Map<string, Promise<LoadedTemplate>>();

interface LoadedTemplate {
  a: ImageData;
  b: ImageData;
  /** Which book each pixel belongs to, for a template of several. */
  books: ImageData | null;
  /** Shading for the back cover, where the template shows one. */
  k: ImageData | null;
  manifest: MockupTemplateManifest;
  s: ImageData | null;
  uv: ImageData;
  uvb: ImageData | null;
}

export const loadTemplate = (base: string): Promise<LoadedTemplate> => {
  const already = loaded.get(base);
  if (already) {
    return already;
  }
  const loading = (async () => {
    const res = await fetch(`${base}/template.json`);
    if (!res.ok) {
      throw new Error(`Mockup template missing: ${base}`);
    }
    const manifest = (await res.json()) as MockupTemplateManifest;
    const { width, height } = manifest;
    const several = (manifest.books ?? 1) > 1;
    const [a, b, uv, s, k, uvb, books] = await Promise.all([
      loadPicture(`${base}/a.jpg`),
      loadPicture(`${base}/b.jpg`),
      loadPicture(`${base}/uv.png`),
      manifest.spine ? loadPicture(`${base}/s.jpg`) : Promise.resolve(null),
      manifest.back ? loadPicture(`${base}/k.jpg`) : Promise.resolve(null),
      manifest.back ? loadPicture(`${base}/uvb.png`) : Promise.resolve(null),
      several ? loadPicture(`${base}/books.png`) : Promise.resolve(null),
    ]);
    return {
      a: pixelsOf(a, width, height),
      b: pixelsOf(b, width, height),
      books: books ? pixelsOf(books, width, height) : null,
      k: k ? pixelsOf(k, width, height) : null,
      manifest,
      s: s ? pixelsOf(s, width, height) : null,
      uv: pixelsOf(uv, width, height),
      uvb: uvb ? pixelsOf(uvb, width, height) : null,
    };
  })();
  loaded.set(base, loading);
  loading.catch(() => loaded.delete(base));
  return loading;
};

/**
 * How far a cover's proportions may be from the template's before it is
 * shown whole rather than stretched. A 6 × 9 cover on a book the mockup's
 * author drew at 0.70 is a 6% stretch, invisible in a photograph; a square
 * cover on the same book is not, and gets the whole picture with the edge
 * color either side.
 */
const STRETCH_TOLERANCE = 0.08;

/**
 * The cover, fitted to the template's expected proportions.
 *
 * A template was warped for the book its author drew, which is rarely the
 * exact trim of the cover it is handed. Cropping cut the title off a 6 × 9
 * cover on a 0.70 book, so a near miss is stretched to fit — nothing lost —
 * and a far one is shown whole on the cover's own edge color. Sampled at
 * twice the largest the cover will appear, so bilinear lookup below has
 * something to average.
 */
const fitCover = (
  cover: HTMLImageElement,
  aspect: number,
  size: number,
  /** Which part of the picture to use, as fractions; the whole by default. */
  window: [number, number, number, number] = [0, 0, 1, 1],
  /** What shows beside a cover too far from the template's proportions. */
  fill = "#293341"
): ImageData => {
  const w = size;
  const h = Math.round(size / aspect);
  const sx = window[0] * cover.naturalWidth;
  const sy = window[1] * cover.naturalHeight;
  const sw = (window[2] - window[0]) * cover.naturalWidth;
  const sh = (window[3] - window[1]) * cover.naturalHeight;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    throw new Error("This browser cannot read pixels back.");
  }
  const own = sw / sh;
  if (Math.abs(own - aspect) / aspect <= STRETCH_TOLERANCE) {
    ctx.drawImage(cover, sx, sy, sw, sh, 0, 0, w, h);
  } else {
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, w, h);
    const scale = Math.min(w / sw, h / sh);
    const dw = sw * scale;
    const dh = sh * scale;
    ctx.drawImage(cover, sx, sy, sw, sh, (w - dw) / 2, (h - dh) / 2, dw, dh);
  }
  return ctx.getImageData(0, 0, w, h);
};

/**
 * Where the back panel sits in a KDP wrap, as fractions of the picture.
 *
 * Worked out from the wrap's proportions and the trim: the sheet is
 * 2 × trim + spine + 2 × bleed wide and trim + 2 × bleed tall, the height is
 * known, so the spine is what is left over and the back is the first trim
 * width after the bleed.
 */
export const wrapBackWindow = (
  wrapAspect: number,
  trimWidthIn: number,
  trimHeightIn: number
): [number, number, number, number] => {
  const bleed = 0.125;
  const totalH = trimHeightIn + bleed * 2;
  const totalW = wrapAspect * totalH;
  return [
    bleed / totalW,
    bleed / totalH,
    (bleed + trimWidthIn) / totalW,
    (bleed + trimHeightIn) / totalH,
  ];
};

/**
 * Renders the cover into the template and returns the cropped window.
 *
 * Bilinear on the cover, because the UV map has sub-pixel precision and a
 * nearest lookup would show the cover's pixel grid as moiré across the warp.
 * Where the template shows a back cover, it takes the wrap's back panel when
 * a wrap is given and the spine color otherwise.
 */
export const renderTemplate = async (
  base: string,
  /**
   * The cover — or, for a template of several books, the covers in book
   * order, left to right. Fewer covers than books wraps around, so one
   * cover on a three-book template is that cover three times.
   */
  cover: HTMLImageElement | HTMLImageElement[],
  options: {
    /** The print wrap, for templates that show the back. */
    back?: {
      image: HTMLImageElement;
      window: [number, number, number, number];
    } | null;
    /** The design's own colors where the card is lit as usual (mockupShade.ts). */
    exact?: boolean;
    outputWidth?: number;
    spine: string;
  }
): Promise<HTMLCanvasElement> => {
  const t = await loadTemplate(base);
  const { width, height, coverAspect, crop } = t.manifest;

  const covers = Array.isArray(cover) ? cover : [cover];
  if (covers.length === 0) {
    throw new Error("A mockup needs a cover.");
  }
  const srcs = covers.map((c) =>
    fitCover(c, coverAspect, 2048, undefined, options.spine)
  );
  const backSrc =
    t.k && options.back
      ? fitCover(
          options.back.image,
          coverAspect,
          2048,
          options.back.window,
          options.spine
        )
      : null;
  const shaded = shade(
    {
      a: t.a.data,
      b: t.b.data,
      back:
        t.k && t.uvb ? { k: t.k.data, src: backSrc, uvb: t.uvb.data } : null,
      books: t.books?.data ?? null,
      covers: srcs,
      exact: options.exact,
      spine: t.s?.data ?? null,
      spineColor: hexToRgb(options.spine),
      uv: t.uv.data,
    },
    width,
    height
  );

  const full = document.createElement("canvas");
  full.width = width;
  full.height = height;
  full
    .getContext("2d")
    ?.putImageData(
      new ImageData(new Uint8ClampedArray(shaded), width, height),
      0,
      0
    );

  // Never upscaled: the window is cut at the template's own resolution, or
  // smaller when asked, so nothing soft is invented between real pixels.
  const outputWidth = Math.min(options.outputWidth ?? crop.width, crop.width);
  const outputHeight = Math.round((outputWidth * crop.height) / crop.width);
  const cropped = document.createElement("canvas");
  cropped.width = outputWidth;
  cropped.height = outputHeight;
  const ctx = cropped.getContext("2d");
  if (!ctx) {
    throw new Error("This browser cannot draw the mockup.");
  }
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(
    full,
    crop.x,
    crop.y,
    crop.width,
    crop.height,
    0,
    0,
    outputWidth,
    outputHeight
  );
  return cropped;
};
