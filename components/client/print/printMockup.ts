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

/** Which baked photograph shows each kind. */
const TEMPLATES: Record<PrintMockupKind, string> = {
  card: "/mockups/print-card",
  cards: "/mockups/print-cards",
  framed: "/mockups/print-poster",
  letterhead: "/mockups/print-letterhead",
  poster: "/mockups/print-poster",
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
  const base = TEMPLATES[kind];
  const res = await fetch(`${base}/template.json`);
  if (!res.ok) {
    throw new Error(`Mockup template missing: ${base}`);
  }
  const { coverAspect } = (await res.json()) as { coverAspect: number };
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
