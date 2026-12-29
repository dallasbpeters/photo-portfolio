import { layersFor } from "../../components/brandGuide/guidePages";
import type { BoardItem } from "../../types";
import { safeName } from "../brand/kitSync/plan";
import { exportPrintPdf, type PrintSpec } from "./exportPrint";

/**
 * A frame's PDF as a print file: what the Mac kit sync writes to the
 * Deliverables folder and the client area prints from
 * (docs/plans/print-orders.md). Both make it here, so both make the same
 * file.
 */

/** Cut pieces: printed with bleed and crop marks. Other frames, flat. */
const PRINTABLE =
  /business\s*card|letterhead|stationery|flyer|envelope|poster|postcard|compliment/i;
const PRINT_SIZE = /^Print · /;
const PDF_EXTENSION = /\.pdf$/i;

/** A deliverable cut to size: bleed, marks, and a print file to order. */
export const isPrintable = (item: BoardItem, label: string): boolean =>
  item.kind === "frame" &&
  (PRINTABLE.test(label) || PRINT_SIZE.test(item.body ?? ""));

/**
 * The frame through the print server, so pictures, SVGs and shapes stay
 * vector. Left in RGB: Ghostscript's CMYK pass turns every gradient into a
 * picture, and print services take RGB and convert it themselves.
 */
export const framePrintPdf = (
  frame: BoardItem,
  items: readonly BoardItem[],
  { cut, label }: { cut: boolean; label: string }
): Promise<{ blob: Blob; spec: PrintSpec }> =>
  exportPrintPdf(
    { ...frame, body: `${label} · ${frame.body ?? "Canvas"}` },
    layersFor({ frame, items: [...items] }),
    null,
    { bleed: cut, cmyk: false, marks: cut }
  );

/**
 * The label a print file was made with, read back from its name
 * (`<label>-<frame name>.pdf`, runDeliverablesSync.ts). The label can hold
 * the print size, so a file made again uses the same one.
 */
export const printLabelOf = (fileName: string, frame: BoardItem): string => {
  const base = fileName.replace(PDF_EXTENSION, "");
  const at = base.lastIndexOf(
    `-${safeName(frame.body || frame.id).slice(0, 48)}`
  );
  return at > 0 ? base.slice(0, at) : base;
};
