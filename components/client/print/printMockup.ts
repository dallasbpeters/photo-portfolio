import { renderTemplate } from "../../../boards/canvas/mockupTemplate";
import type { MockupKind } from "../../../boards/studio/mockup/settings";
import type { PrintFile, PrintProduct } from "../../../config/printers";

/**
 * The print product shown as the real thing: the design baked into a
 * photographed mockup (public/mockups/print-*, made from the Envato PSDs in
 * templates/ by scripts/bake-mockup.py) — a stack of business cards, a sheet
 * of letterhead, a card front and back, a hanging poster.
 */

export type PrintMockupKind = Extract<
  MockupKind,
  "card" | "cards" | "framed" | "letterhead" | "poster"
>;

const FRAMED = /fra(me|med)?(-|_|$)/i;

/** Which object shows a product, from the printed size and the product code. */
export const mockupKindFor = (
  product: Pick<PrintProduct, "mockup" | "sku">,
  file: Pick<PrintFile, "heightIn" | "widthIn"> | undefined
): PrintMockupKind => {
  if (product.mockup) {
    return product.mockup;
  }
  if (FRAMED.test(product.sku)) {
    return "framed";
  }
  const w = file?.widthIn ?? 0;
  const h = file?.heightIn ?? 0;
  const long = Math.max(w, h);
  const short = Math.min(w, h);
  if (!(long > 0)) {
    return "poster";
  }
  if (long <= 4 && short <= 2.6) {
    return "cards";
  }
  const pageShaped = short >= 7.5 && short <= 9 && long / short > 1.25;
  if (pageShaped && long / short < 1.5) {
    return "letterhead";
  }
  return long <= 8.5 ? "card" : "poster";
};

/**
 * The baked photographs that can show each kind. Each holds the printed
 * object at one shape (template.json's coverAspect); the one closest to the
 * design's own shape is used, so an 85 × 55 mm card is not squeezed onto a
 * 3.5 × 2 in stack with bands at its ends.
 */
const TEMPLATES: Record<PrintMockupKind, readonly string[]> = {
  card: ["/mockups/print-card"],
  cards: ["/mockups/print-cards", "/mockups/print-cards-eu"],
  framed: ["/mockups/print-poster", "/mockups/print-poster-us"],
  letterhead: ["/mockups/print-letterhead", "/mockups/print-letterhead-us"],
  poster: ["/mockups/print-poster", "/mockups/print-poster-us"],
};

/** Long side over short side: the shape, whichever way it is turned. */
const shapeOf = (aspect: number): number => (aspect >= 1 ? aspect : 1 / aspect);

/**
 * Of `candidates` (each a template's coverAspect), the index of the one
 * nearest in shape to a picture `width` × `height`, turned either way.
 */
export const closestTemplate = (
  candidates: readonly number[],
  width: number,
  height: number
): number => {
  if (!(width > 0 && height > 0)) {
    return 0;
  }
  const own = Math.log(shapeOf(width / height));
  let best = 0;
  let bestGap = Number.POSITIVE_INFINITY;
  candidates.forEach((aspect, i) => {
    const gap = Math.abs(Math.log(shapeOf(aspect)) - own);
    if (gap < bestGap) {
      best = i;
      bestGap = gap;
    }
  });
  return best;
};

const manifests = new Map<string, Promise<number>>();

/** A template's coverAspect, read once. */
const coverAspectOf = (base: string): Promise<number> => {
  const known = manifests.get(base);
  if (known) {
    return known;
  }
  const next = fetch(`${base}/template.json`).then(async (res) => {
    if (!res.ok) {
      throw new Error(`Mockup template missing: ${base}`);
    }
    const { coverAspect } = (await res.json()) as { coverAspect: number };
    return coverAspect;
  });
  manifests.set(base, next);
  next.catch(() => manifests.delete(base));
  return next;
};

/** The size of a picture, read from the picture itself. */
const sizeOf = async (
  picture: Blob
): Promise<{ height: number; width: number }> => {
  const bitmap = await createImageBitmap(picture);
  const size = { height: bitmap.height, width: bitmap.width };
  bitmap.close();
  return size;
};

/** Width of a mockup picture; the photograph sets the height (3:2). */
export const MOCKUP_WIDTH = 1200;

const made = new Map<string, Promise<Blob>>();

const imageOf = (src: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Could not read the design"));
    image.src = src;
  });

/**
 * The picture as an image, turned a quarter when it lies the other way from
 * the object in the photograph: a portrait business card on a landscape
 * stack reads sideways rather than shrunk inside a band of color.
 */
const uprightFor = async (
  picture: Blob,
  landscape: boolean
): Promise<HTMLImageElement> => {
  const url = URL.createObjectURL(picture);
  try {
    const image = await imageOf(url);
    const wide = image.naturalWidth >= image.naturalHeight;
    if (wide === landscape) {
      return image;
    }
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalHeight;
    canvas.height = image.naturalWidth;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("This browser cannot draw the mockup.");
    }
    ctx.translate(canvas.width, 0);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(image, 0, 0);
    return await imageOf(canvas.toDataURL("image/png"));
  } finally {
    URL.revokeObjectURL(url);
  }
};

const draw = async (
  kind: PrintMockupKind,
  front: Blob,
  back: Blob | null
): Promise<Blob> => {
  const bases = TEMPLATES[kind];
  const [aspects, size] = await Promise.all([
    Promise.all(bases.map(coverAspectOf)),
    sizeOf(front),
  ]);
  const pick = closestTemplate(aspects, size.width, size.height);
  const base = bases[pick] ?? bases[0];
  const coverAspect = aspects[pick] ?? aspects[0] ?? 1;
  const landscape = coverAspect >= 1;
  const cover = await uprightFor(front, landscape);
  // With no back of its own, the back shows the front again: two stacks of
  // the same card, not one card and a blank.
  const other = back ? await uprightFor(back, landscape) : cover;
  const canvas = await renderTemplate(base, cover, {
    back: { image: other, window: [0, 0, 1, 1] },
    outputWidth: MOCKUP_WIDTH,
    spine: "#ffffff",
  });
  return await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(new Error("Could not save the mockup")),
      "image/jpeg",
      0.9
    )
  );
};

/**
 * The mockup of a design as `kind`, as a JPEG. `key` names the design, so the
 * same design is drawn once however many tiles show it. `back` is the other
 * side, for the objects that show both.
 */
export const printMockupOf = (
  key: string,
  picture: () => Promise<Blob>,
  kind: PrintMockupKind,
  back?: (() => Promise<Blob>) | null
): Promise<Blob> => {
  const id = `${key}|${kind}`;
  const known = made.get(id);
  if (known) {
    return known;
  }
  const next = Promise.all([picture(), back ? back() : null]).then(
    ([front, other]) => draw(kind, front, other)
  );
  made.set(id, next);
  next.catch(() => made.delete(id));
  return next;
};
