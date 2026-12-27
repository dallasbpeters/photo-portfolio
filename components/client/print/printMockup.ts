import {
  MOCKUP_DEFAULTS,
  type MockupKind,
  type MockupSettings,
  withKind,
} from "../../../boards/studio/mockup/settings";
import type { PrintFile, PrintProduct } from "../../../config/printers";

/**
 * The print product shown as the real thing: the design on a 3D business
 * card, letterhead, card, poster or framed print, drawn by the Mockup
 * Studio's stage (boards/studio/mockup) on a canvas nobody sees.
 */

export type PrintMockupKind = Extract<
  MockupKind,
  "card" | "cards" | "framed" | "letterhead" | "poster"
>;

const FRAMED = /fra(me|med)?(-|_|$)/i;

/** Which object shows a product, from the printed size and the product code. */
export const mockupKindFor = (
  product: Pick<PrintProduct, "sku">,
  file: Pick<PrintFile, "heightIn" | "widthIn"> | undefined
): PrintMockupKind => {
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

/** How each object sits: cards and paper flat on the table, prints up. */
const POSES: Record<PrintMockupKind, Partial<MockupSettings>> = {
  card: { lift: 0.04, rotX: 18, rotY: 0, rotZ: -10 },
  cards: { lift: 0.04, rotX: 22, rotY: 0, rotZ: -8 },
  framed: { lift: 0.35, rotX: 4, rotY: -18, rotZ: 0 },
  letterhead: { lift: 0.04, rotX: 24, rotY: 0, rotZ: -6 },
  poster: { lift: 0.35, rotX: 4, rotY: -18, rotZ: 0 },
};

export const settingsFor = (kind: PrintMockupKind): MockupSettings => ({
  ...withKind(MOCKUP_DEFAULTS, kind),
  ...POSES[kind],
  surface: kind === "cards" || kind === "card" ? "linen" : "paper",
});

/** Width and height of a mockup picture: 4:3, like the product tiles. */
export const MOCKUP_SIZE = { height: 900, width: 1200 } as const;

type Stage = import("../../../boards/studio/mockup/mockupScene").MockupStage;

let stage: Promise<Stage> | null = null;
/** One drawing at a time: the stage holds one picture. */
let queue: Promise<unknown> = Promise.resolve();
const made = new Map<string, Promise<Blob>>();

const stageNow = (): Promise<Stage> => {
  stage ??= import("../../../boards/studio/mockup/mockupScene").then(
    ({ MockupStage }) => new MockupStage(document.createElement("canvas"))
  );
  return stage;
};

const draw = async (picture: Blob, kind: PrintMockupKind): Promise<Blob> => {
  const s = await stageNow();
  const url = URL.createObjectURL(picture);
  try {
    await s.setPicture(url);
    s.apply(settingsFor(kind));
    return await s.snapshot(MOCKUP_SIZE.width, MOCKUP_SIZE.height);
  } finally {
    await s.setPicture(null);
    URL.revokeObjectURL(url);
  }
};

/**
 * The mockup of a picture as `kind`, as a PNG. `key` names the picture, so
 * the same design is drawn once however many tiles show it.
 */
export const printMockupOf = (
  key: string,
  picture: () => Promise<Blob>,
  kind: PrintMockupKind
): Promise<Blob> => {
  const id = `${key}|${kind}`;
  const known = made.get(id);
  if (known) {
    return known;
  }
  const next = queue.then(async () => draw(await picture(), kind));
  queue = next.catch(() => undefined);
  made.set(id, next);
  next.catch(() => made.delete(id));
  return next;
};
