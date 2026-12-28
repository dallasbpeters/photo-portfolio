import { renderTemplate } from "../../../boards/canvas/mockupTemplate";
import {
  closestTemplate,
  MOCKUP_TEMPLATES,
  MOCKUP_WIDTH,
  type PrintMockupKind,
} from "../../../config/printMockupPlan";

/**
 * The print product shown as the real thing: the design baked into a
 * photographed mockup (public/mockups/print-*, made from the Envato PSDs in
 * templates/ by scripts/bake-mockup.py) — a stack of business cards, a sheet
 * of letterhead, a card front and back, a hanging poster.
 */

/** The template folders under public/ for a kind. */
const basesFor = (kind: PrintMockupKind): string[] =>
  MOCKUP_TEMPLATES[kind].map((id) => `/mockups/${id}`);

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
  const bases = basesFor(kind);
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
    exact: true,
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
