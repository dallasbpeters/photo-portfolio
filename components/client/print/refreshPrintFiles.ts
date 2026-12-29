import { printDesignOf } from "../../../boards/creative/printDesign";
import {
  framePrintPdf,
  printLabelOf,
} from "../../../boards/creative/printFile";
import type { PrintFile } from "../../../config/printers";
import { boardsApi } from "../../../services/portfolioService";
import { publishPrintFile } from "../../../services/printOrdersApi";
import type { BoardItem } from "../../../types";

/**
 * Print files made again from their designs as they are now, where a design
 * changed since its file was made: a client's edit (a phone number, the
 * letter's words) reaches the printer. A file is `<board>:<frame>` in its
 * source; one whose frame is gone is left as it is.
 */

/** The board and frame a print file was made from. */
export const sourceOf = (
  file: Pick<PrintFile, "source">
): { boardId: string; frameId: string } | null => {
  const [boardId, frameId] = file.source.split(":");
  return boardId && frameId ? { boardId, frameId } : null;
};

export interface MadeFile {
  /** The new PDF, or null when the design had not changed. */
  blob: Blob | null;
  file: PrintFile;
}

/** A print file to make for a design that has none yet. */
export type NewPrintFile = Pick<PrintFile, "name" | "source"> & {
  design?: undefined;
};

/**
 * One file, made again from `items` when its design changed, or made for
 * the first time when the design has none (`NewPrintFile`).
 */
export const refreshPrintFile = async <F extends PrintFile | NewPrintFile>(
  kitId: string,
  file: F,
  frame: BoardItem,
  items: readonly BoardItem[]
): Promise<{ blob: Blob | null; file: F }> => {
  const design = await printDesignOf(frame, [...items]);
  if (file.design === design) {
    return { blob: null, file };
  }
  const { blob, spec } = await framePrintPdf(frame, [...items], {
    cut: true,
    label: printLabelOf(file.name, frame),
  });
  await publishPrintFile(kitId, {
    bleedIn: spec.bleedIn,
    blob,
    design,
    heightIn: spec.heightIn,
    name: file.name,
    source: file.source,
    widthIn: spec.widthIn,
  });
  return { blob, file };
};

/** The files made again where their designs changed; how many were. */
export const refreshPrintFiles = async (
  kitId: string,
  files: readonly PrintFile[]
): Promise<number> => {
  const boards = new Map<string, Promise<BoardItem[]>>();
  const itemsOf = (boardId: string) => {
    let known = boards.get(boardId);
    if (!known) {
      known = boardsApi.get(boardId).then((board) => board.items ?? []);
      boards.set(boardId, known);
    }
    return known;
  };
  let made = 0;
  for (const file of files) {
    const from = sourceOf(file);
    if (!from) {
      continue;
    }
    // biome-ignore lint/performance/noAwaitInLoops: one print at a time; the print server takes one job at once.
    const items = await itemsOf(from.boardId);
    const frame = items.find(
      (item) => item.id === from.frameId && item.kind === "frame"
    );
    if (!frame) {
      continue;
    }
    const { blob } = await refreshPrintFile(kitId, file, frame, items);
    made += blob ? 1 : 0;
  }
  return made;
};
