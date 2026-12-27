import { useEffect, useRef, useState } from "react";
import type { PrintFile, PrintProduct } from "../../../config/printers";
import {
  mockupKindFor,
  type PrintMockupKind,
  printMockupOf,
} from "./printMockup";
import { printPictureOf } from "./printPicture";

export type MockupState =
  | { state: "drawing" }
  | { state: "failed" }
  | { state: "ready"; url: string };

/** A blob turned into an address for an <img>, freed when it changes. */
const useBlobUrl = (
  key: string | null,
  make: (() => Promise<Blob>) | null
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
      .then((blob) => {
        if (live) {
          url = URL.createObjectURL(blob);
          setShown({ state: "ready", url });
        }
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

/** The file a product prints first: its front, or its one side. */
export const mainFileOf = (
  product: PrintProduct,
  files: readonly PrintFile[]
): PrintFile | undefined => {
  const front =
    product.assets.find((a) => a.printArea !== "back") ?? product.assets[0];
  return files.find((f) => f.id === front?.fileId);
};

/** The file a product prints on its back, when it has one. */
const backFileOf = (
  product: PrintProduct,
  files: readonly PrintFile[]
): PrintFile | undefined => {
  const back = product.assets.find((a) => a.printArea === "back");
  return back ? files.find((f) => f.id === back.fileId) : undefined;
};

/** A product's mockup, from its print files. */
export const useProductMockup = (
  product: PrintProduct | undefined,
  files: readonly PrintFile[]
): MockupState & { kind: PrintMockupKind } => {
  const file = product ? mainFileOf(product, files) : undefined;
  const back = product ? backFileOf(product, files) : undefined;
  const kind = product ? mockupKindFor(product, file) : "poster";
  const key = file
    ? `${file.url}|${file.updatedAt}|${back ? `${back.url}|${back.updatedAt}` : ""}`
    : null;
  const shown = useBlobUrl(
    key ? `${key}|${kind}` : null,
    file && key
      ? () =>
          printMockupOf(
            key,
            () => printPictureOf(file),
            kind,
            back ? () => printPictureOf(back) : null
          )
      : null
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

/** A print file's flat picture: one side, as printed. */
export const useFilePicture = (file: PrintFile | undefined): MockupState =>
  useBlobUrl(
    file ? `${file.url}|${file.updatedAt}|flat` : null,
    file ? () => printPictureOf(file) : null
  );
