import type { PrintFile, PrintProduct } from "./printers.ts";

/**
 * What a print product's mockup is made of, for the server that draws it
 * (api/_lib/printMockupRender.ts) and the client that shows it: which
 * photograph, which page of which file goes on the front and the back, and
 * the fixed address the finished picture is kept at. The same product and
 * the same files always give the same address, so the products list can
 * name a mockup before anyone asks for it.
 */

export type PrintMockupKind =
  | "card"
  | "cards"
  | "envelope"
  | "framed"
  | "letterhead"
  | "poster";

/** Raise to draw every mockup again (a template or the drawing changed). */
export const MOCKUP_VERSION = 5;

/** Width of a finished mockup, in pixels; the photograph sets the height. */
export const MOCKUP_WIDTH = 1200;

/**
 * The baked photographs that can show each kind (public/mockups/print-*).
 * The one nearest the design's shape is used (closestTemplate), so an
 * 85 × 55 mm card is not squeezed onto a 3.5 × 2 in stack.
 */
export const MOCKUP_TEMPLATES: Record<PrintMockupKind, readonly string[]> = {
  card: ["print-card"],
  cards: ["print-cards", "print-cards-eu", "print-cards-tall"],
  envelope: ["print-envelope"],
  framed: ["print-poster", "print-poster-us"],
  letterhead: ["print-letterhead", "print-letterhead-us"],
  poster: ["print-poster", "print-poster-us"],
};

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

/** Long side over short side: the shape, whichever way it is turned. */
const shapeOf = (aspect: number): number => (aspect >= 1 ? aspect : 1 / aspect);

/**
 * Of `candidates` (each a template's coverAspect), the index of the one
 * nearest in shape to a picture `width` × `height`. A photo that holds the
 * design the same way up wins (a tall card on the tall cards); only when
 * there is none is a design turned a quarter to fit.
 */
export const closestTemplate = (
  candidates: readonly number[],
  width: number,
  height: number
): number => {
  if (!(width > 0 && height > 0)) {
    return 0;
  }
  const tall = height > width;
  const sameWay = candidates.some((aspect) => aspect < 1 === tall);
  const own = Math.log(shapeOf(width / height));
  let best = 0;
  let bestGap = Number.POSITIVE_INFINITY;
  candidates.forEach((aspect, i) => {
    if (sameWay && aspect < 1 !== tall) {
      return;
    }
    const gap = Math.abs(Math.log(shapeOf(aspect)) - own);
    if (gap < bestGap) {
      best = i;
      bestGap = gap;
    }
  });
  return best;
};

/** One printed side: a page of a print file. */
export interface MockupSide {
  file: PrintFile;
  /** From 1. */
  page: number;
}

/** The file a product prints first: its front, or its one side. */
export const mainFileOf = (
  product: Pick<PrintProduct, "assets">,
  files: readonly PrintFile[]
): PrintFile | undefined => {
  const front =
    product.assets.find((a) => a.printArea !== "back") ?? product.assets[0];
  return files.find((f) => f.id === front?.fileId);
};

/**
 * A product's printed sides, front first. The back is its own file where
 * the product has one, else the second page of a two-page file (a business
 * card made as one PDF, front and back).
 */
export const printSidesOf = (
  product: Pick<PrintProduct, "assets">,
  files: readonly PrintFile[]
): MockupSide[] => {
  const main = mainFileOf(product, files);
  if (!main) {
    return [];
  }
  const backAsset = product.assets.find(
    (a) => a.printArea === "back" && a.fileId !== main.id
  );
  const backFile = backAsset
    ? files.find((f) => f.id === backAsset.fileId)
    : undefined;
  if (backFile) {
    return [
      { file: main, page: 1 },
      { file: backFile, page: 1 },
    ];
  }
  return main.pages > 1
    ? [
        { file: main, page: 1 },
        { file: main, page: 2 },
      ]
    : [{ file: main, page: 1 }];
};

/** Two primes just under 2³², one per half of the hash. */
const PRIME_A = 4_294_967_291;
const PRIME_B = 4_294_967_279;

/** A short, stable hash of a string, as 16 hex digits. */
const hashOf = (text: string): string => {
  let a = 7;
  let b = 11;
  for (let i = 0; i < text.length; i += 1) {
    const c = text.charCodeAt(i);
    // Each step stays under 2⁴⁰: exact in a double, so every engine agrees.
    a = (a * 131 + c) % PRIME_A;
    b = (b * 137 + c) % PRIME_B;
  }
  return `${a.toString(16).padStart(8, "0")}${b.toString(16).padStart(8, "0")}`;
};

/** Everything a mockup is drawn from, so the server needs nothing else. */
export interface MockupPlan {
  kind: PrintMockupKind;
  /** Blob storage path the finished JPEG is kept at. */
  path: string;
  sides: MockupSide[];
  /** The public address of `path`, in the store the print files are in. */
  url: string;
}

export const mockupPlanOf = (
  kitId: string,
  product: Pick<PrintProduct, "assets" | "mockup" | "sku">,
  files: readonly PrintFile[]
): MockupPlan | null => {
  const sides = printSidesOf(product, files);
  const [front] = sides;
  if (!front) {
    return null;
  }
  const kind = mockupKindFor(product, front.file);
  const key = JSON.stringify([
    MOCKUP_VERSION,
    kind,
    ...sides.map((s) => [s.file.url, s.file.updatedAt, s.page]),
  ]);
  const path = `print-mockups/${kitId}/${hashOf(key)}.jpg`;
  let origin = "";
  try {
    ({ origin } = new URL(front.file.url));
  } catch {
    return null;
  }
  return { kind, path, sides, url: `${origin}/${path}` };
};
