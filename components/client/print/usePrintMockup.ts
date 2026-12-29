import { useEffect, useRef, useState } from "react";
import type { PrintFile, PrintProduct } from "../../../config/printers";
import {
  mockupKindFor,
  type PrintMockupKind,
  printSidesOf,
} from "../../../config/printMockupPlan";
import { drawPrintMockups } from "../../../services/printOrdersApi";
import { printMockupOf } from "./printMockup";
import { printPictureOf } from "./printPicture";

export type MockupState =
  | { state: "drawing" }
  | { state: "failed" }
  | { state: "ready"; url: string };

/**
 * A picture for an <img>: a blob, turned into an address that is freed when
 * it changes, or an address already.
 */
const useBlobUrl = (
  key: string | null,
  make: (() => Promise<Blob | string>) | null
): MockupState => {
  const [shown, setShown] = useState<MockupState>({ state: "drawing" });
  // `make` is new each render; `key` names what it makes, so only a new key
  // draws again.
  const maker = useRef(make);
  maker.current = make;
  useEffect(() => {
    const run = maker.current;
    if (!(key && run)) {
      setShown({ state: "drawing" });
      return;
    }
    let live = true;
    let url = "";
    setShown({ state: "drawing" });
    run()
      .then((made) => {
        if (!live) {
          return;
        }
        // An address (a mockup the server keeps) is shown as it is.
        if (typeof made === "string") {
          setShown({ state: "ready", url: made });
          return;
        }
        url = URL.createObjectURL(made);
        setShown({ state: "ready", url });
      })
      .catch(() => {
        if (live) {
          setShown({ state: "failed" });
        }
      });
    return () => {
      live = false;
      if (url) {
        URL.revokeObjectURL(url);
      }
    };
  }, [key]);
  return shown;
};

/** Whether a picture's address loads: a mockup the server has kept. */
const loads = (url: string): Promise<boolean> =>
  new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(true);
    img.onerror = () => resolve(false);
    img.src = url;
  });

/** Products whose mockup the server is asked for, per brand, in one go. */
const asked = new Map<string, Map<string, (url: string | null) => void>>();

const askServer = (kitId: string, productId: string): Promise<string | null> =>
  new Promise((resolve) => {
    let batch = asked.get(kitId);
    if (!batch) {
      const fresh = new Map<string, (url: string | null) => void>();
      asked.set(kitId, fresh);
      batch = fresh;
      // The gallery's tiles ask together: one request draws them all.
      setTimeout(() => {
        asked.delete(kitId);
        drawPrintMockups(kitId, [...fresh.keys()])
          .then((urls) => {
            for (const [id, done] of fresh) {
              done(urls[id] ?? null);
            }
          })
          .catch(() => {
            for (const done of fresh.values()) {
              done(null);
            }
          });
      }, 50);
    }
    batch.set(productId, resolve);
  });

/**
 * The server's mockup (config/printMockupPlan.ts): shown at once when it is
 * kept, drawn on the server when not, and drawn here only when that fails.
 */
const serverMockup = async (
  kitId: string,
  product: PrintProduct,
  drawHere: () => Promise<Blob>
): Promise<Blob | string> => {
  const url = product.mockupUrl;
  if (url) {
    if (await loads(url)) {
      return url;
    }
    const drawn = await askServer(kitId, product.id);
    if (drawn && (await loads(`${drawn}?drawn=1`))) {
      return `${drawn}?drawn=1`;
    }
  }
  return drawHere();
};

/** A product's mockup: the server's, else drawn from its print files. */
export const useProductMockup = (
  product: PrintProduct | undefined,
  files: readonly PrintFile[],
  kitId: string
): MockupState & { kind: PrintMockupKind } => {
  const sides = product ? printSidesOf(product, files) : [];
  const [front, back] = sides;
  const kind = product ? mockupKindFor(product, front?.file) : "poster";
  const key = front
    ? sides.map((s) => `${s.file.url}|${s.file.updatedAt}|${s.page}`).join("|")
    : null;
  const drawHere = () =>
    front && key
      ? printMockupOf(
          key,
          () => printPictureOf(front.file, front.page),
          kind,
          back ? () => printPictureOf(back.file, back.page) : null
        )
      : Promise.reject(new Error("No design"));
  const shown = useBlobUrl(
    key ? `${key}|${kind}|${product?.mockupUrl ?? ""}` : null,
    front && product ? () => serverMockup(kitId, product, drawHere) : null
  );
  return { ...shown, kind };
};

/** A mockup of a picture already drawn (the design screen's own sides). */
export const usePictureMockup = (
  key: string | null,
  picture: (() => Promise<Blob>) | null,
  kind: PrintMockupKind
): MockupState =>
  useBlobUrl(
    key ? `${key}|${kind}` : null,
    key && picture ? () => printMockupOf(key, picture, kind) : null
  );

/** A page of a print file, flat: one side, as printed. */
export const useFilePicture = (
  file: PrintFile | undefined,
  page = 1
): MockupState =>
  useBlobUrl(
    file ? `${file.url}|${file.updatedAt}|${page}|flat` : null,
    file ? () => printPictureOf(file, page) : null
  );
