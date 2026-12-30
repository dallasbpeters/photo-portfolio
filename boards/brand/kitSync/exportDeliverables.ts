import {
  sideSvg,
  sidesVectorPdf,
} from "../../../components/client/stationeryModel";
import {
  type BrandDeck,
  STATIONERY_SIDES,
  type Stationery,
} from "../../../config/clientBrand";
import type { KitDeliverable } from "../../../config/kitDeliverables";
import type { PrintFile } from "../../../config/printers";
import type { BrandKit } from "../../../services/brandKitService";
import { brandKitsApi } from "../../../services/brandKitService";
import {
  brandSharingApi,
  clientBrandsApi,
} from "../../../services/clientBrandsApi";
import {
  type PrintFileUpload,
  printOrdersApi,
  publishPrintFile,
} from "../../../services/printOrdersApi";
import { readPostBoard } from "../../../services/socialPostService";
import type { Board, BoardItem } from "../../../types";
import { printDesignOf } from "../../creative/printDesign";
import { framePrintPdf, isPrintable } from "../../creative/printFile";
import { imageOf } from "../../tools/itemContext";
import {
  cleanUp,
  emptyGone,
  type Gone,
  noteMissing,
} from "./deliverableCleanup";
import {
  type DeliverableRecord,
  PART,
  sourceKey,
  uniqueName,
} from "./deliverableRecord";
import { safeName } from "./plan";
import { reasonOf } from "./runPart";

/**
 * The canvas side of the Deliverables sync (runDeliverablesSync.ts): each
 * deliverable frame, deck and piece of stationery written to the folder as
 * a file, and its print PDF kept online as the deliverable's print file.
 */

interface LocalDeliverable {
  boardId: string;
  itemId: string | null;
  label: string;
}

const base64Of = async (blob: Blob): Promise<string> => {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  const chunkSize = 0x80_00;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
};

const shaOf = async (blob: Blob): Promise<string> => {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    await blob.arrayBuffer()
  );
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
};

/** What an item's file is made from: the item, a frame's layers, the printer. */
const designOf = (item: BoardItem, board: Board): Promise<string> =>
  printDesignOf(item, board.items ?? []);

const allSources = (
  deliverables: readonly KitDeliverable[],
  decks: readonly BrandDeck[]
): LocalDeliverable[] => {
  const sources = new Map<string, LocalDeliverable>();
  for (const deliverable of deliverables) {
    sources.set(sourceKey(deliverable.boardId, deliverable.itemId), {
      ...deliverable,
    });
  }
  for (const deck of decks) {
    if (
      deck.kind !== "slides" &&
      deck.kind !== "card" &&
      deck.kind !== "letterhead" &&
      deck.kind !== "envelope" &&
      deck.kind !== "deliverable"
    ) {
      continue;
    }
    const key = deck.frameId
      ? sourceKey(deck.boardId, deck.frameId)
      : `${deck.boardId}:*`;
    sources.set(key, {
      boardId: deck.boardId,
      itemId: deck.frameId ?? null,
      label: deck.name,
    });
  }
  return [...sources.values()];
};

const itemFor = (board: Board, itemId: string): BoardItem | undefined =>
  board.items?.find((item) => item.id === itemId);

const exportItem = async (
  item: BoardItem,
  board: Board,
  label: string
): Promise<{
  blob: Blob;
  extension: string;
  print?: Omit<PrintFileUpload, "blob" | "name" | "source">;
}> => {
  if (item.kind === "frame") {
    // Every frame goes through the print server, so pictures, SVGs and
    // shapes stay vector (guidePdf drew the whole page as one JPEG).
    const cut = isPrintable(item, label);
    const { blob, spec } = await framePrintPdf(item, board.items ?? [], {
      cut,
      label,
    });
    // Only print deliverables become print files a client can order.
    const print = cut
      ? {
          bleedIn: spec.bleedIn,
          heightIn: spec.heightIn,
          widthIn: spec.widthIn,
        }
      : undefined;
    return { blob, extension: "pdf", print };
  }
  const url = imageOf(item);
  if (!url) {
    throw new Error(`“${label}” has no downloadable image or frame.`);
  }
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`“${label}” download answered ${response.status}.`);
  }
  const type = response.headers.get("content-type") ?? "image/png";
  let extension = "png";
  if (type.includes("jpeg")) {
    extension = "jpg";
  } else if (type.includes("webp")) {
    extension = "webp";
  }
  return { blob: await response.blob(), extension };
};

/** What the boards API says of a board that no longer exists. */
const BOARD_GONE = "Board not found";

const itemsFor = (source: LocalDeliverable, board: Board): BoardItem[] => {
  const boardItems = board.items ?? [];
  if (!source.itemId) {
    return boardItems.filter((item) => item.kind === "frame");
  }
  const found = itemFor(board, source.itemId);
  return found ? [found] : [];
};

/**
 * The print PDF kept online too, as the deliverable's print file, so the
 * client can send it to their printer (docs/plans/print-orders.md). A
 * failure here does not fail the sync: the file on the Mac is written.
 */
const keepPrintFile = async (
  kitId: string,
  file: PrintFileUpload
): Promise<boolean> => {
  try {
    await publishPrintFile(kitId, file);
    return true;
  } catch {
    // Tried again on the next pass: the record is not marked printed.
    return false;
  }
};

const syncedLine = (
  label: string,
  folder: string,
  { fromSite, printed }: { fromSite: boolean; printed: boolean }
): string => {
  if (fromSite) {
    return `Brought ${label}'s print file down from the site to ${folder}/Deliverables`;
  }
  return `Synced ${label} to ${folder}/Deliverables${
    printed ? ", and as a print file" : ""
  }`;
};

/**
 * The print file online, when it is this design's: made by the client area
 * (a client edited and printed it) or by an earlier sync. The site is the
 * truth, so the file comes down as it is and is not printed again here.
 */
const onlineCopy = async (
  online: ReadonlyMap<string, PrintFile>,
  source: string,
  design: string
): Promise<Blob | null> => {
  const file = online.get(source);
  if (file?.design !== design) {
    return null;
  }
  try {
    const res = await fetch(file.url);
    return res.ok ? await res.blob() : null;
  } catch {
    return null;
  }
};

const exportOne = async (
  sync: KitSyncBridge,
  kitId: string,
  folder: string,
  source: LocalDeliverable,
  item: BoardItem,
  board: Board,
  localByName: Map<string, KitSyncFile>,
  record: DeliverableRecord,
  /** The site's print files by source; null when they couldn't be read. */
  online: ReadonlyMap<string, PrintFile> | null
): Promise<{ failed?: string; line?: string }> => {
  const { parts } = sync;
  if (!parts) {
    return {};
  }
  try {
    const exportSource = sourceKey(source.boardId, item.id);
    const design = await designOf(item, board);
    // Unchanged since its file was written, and the file is untouched: the
    // print server is not asked to print it again.
    const same = Object.entries(record.exports).find(
      ([, entry]) => entry.source === exportSource && entry.design === design
    );
    // Owed: never printed, or printed once and its file is gone from the
    // site since (deleted there). Only said when the site's list was read.
    const gone = online !== null && !online.has(exportSource);
    const owed =
      isPrintable(item, source.label) && (!same?.[1].printed || gone);
    if (same && localByName.get(same[0])?.sha === same[1].sha && !owed) {
      return {};
    }
    const copy = isPrintable(item, source.label)
      ? await onlineCopy(online ?? new Map(), exportSource, design)
      : null;
    const { blob, extension, print } = copy
      ? { blob: copy, extension: "pdf", print: undefined }
      : await exportItem(item, board, source.label);
    // Already online: only the Mac's copy is written.
    const fromSite = Boolean(copy);
    const name = uniqueName(
      `${safeName(source.label)}-${safeName(item.body || item.id).slice(0, 48)}`,
      extension,
      exportSource,
      item.id,
      record
    );
    // A file already online is not sent back up: only the Mac's copy.
    const keep = async (): Promise<boolean> =>
      fromSite ||
      (print
        ? await keepPrintFile(kitId, {
            ...print,
            blob,
            design,
            name,
            source: exportSource,
          })
        : false);
    const nextSha = await shaOf(blob);
    const previous =
      record.exports[name] ??
      Object.values(record.exports).find(
        (entry) => entry.source === exportSource
      );
    // The canvas is the source: a file of ours that changed on disk is
    // written again, not left stale (the name is never a client's file).
    const onDisk = localByName.get(name)?.sha;
    if (previous?.sha === nextSha && onDisk === previous.sha) {
      if (record.exports[name] === previous) {
        const printed = (previous.printed && !gone) || (await keep());
        record.exports[name] = { ...previous, design, printed };
      }
      return {};
    }
    const base64 = await base64Of(blob);
    const writtenSha = await parts.write(folder, PART, name, base64);
    localByName.set(name, { name, sha: writtenSha, size: blob.size });
    const printed = await keep();
    record.exports[name] = {
      design,
      printed,
      sha: writtenSha,
      source: exportSource,
    };
    return { line: syncedLine(source.label, folder, { fromSite, printed }) };
  } catch (error) {
    return { failed: `${source.label} (${reasonOf(error)})` };
  }
};

const exportStationery = async (
  sync: KitSyncBridge,
  kit: BrandKit,
  folder: string,
  stationery: Stationery[],
  localByName: Map<string, KitSyncFile>,
  record: DeliverableRecord
): Promise<{ failed: string[]; lines: string[] }> => {
  const failed: string[] = [];
  const lines: string[] = [];
  const { parts } = sync;
  if (!parts) {
    return { failed, lines };
  }
  for (const item of stationery) {
    if (!item.design) {
      continue;
    }
    try {
      // biome-ignore lint/performance/noAwaitInLoops: keep one stationery PDF in memory at a time.
      const sides = await Promise.all(
        STATIONERY_SIDES[item.kind].map(async (side) => ({
          side,
          svg: await sideSvg(kit, side, item.sides[side] ?? {}),
        }))
      );
      const { blob, heightIn, widthIn } = await sidesVectorPdf(sides);
      const exportSource = `stationery:${item.id}`;
      const name = uniqueName(
        `${safeName(item.kind)}-${safeName(item.name)}`,
        "pdf",
        exportSource,
        item.id,
        record
      );
      const nextSha = await shaOf(blob);
      const previous =
        record.exports[name] ??
        Object.values(record.exports).find(
          (entry) => entry.source === exportSource
        );
      const printFile = {
        bleedIn: 0,
        blob,
        heightIn,
        name,
        pages: sides.length,
        source: exportSource,
        widthIn,
      };
      const onDisk = localByName.get(name)?.sha;
      if (previous?.sha === nextSha && onDisk === previous.sha) {
        if (record.exports[name] === previous && !previous.printed) {
          previous.printed = await keepPrintFile(kit.id, printFile);
        }
        continue;
      }
      const writtenSha = await parts.write(
        folder,
        PART,
        name,
        await base64Of(blob)
      );
      localByName.set(name, { name, sha: writtenSha, size: blob.size });
      const printed = await keepPrintFile(kit.id, printFile);
      record.exports[name] = {
        printed,
        sha: writtenSha,
        source: exportSource,
      };
      lines.push(
        `Synced ${item.name} to ${folder}/Deliverables${
          printed ? ", and as a print file" : ""
        }`
      );
    } catch (error) {
      failed.push(`${item.name} (${reasonOf(error)})`);
    }
  }
  return { failed, lines };
};

/** The same failure said once, with how many times: "Flyer cover (…) ×5". */
export const counted = (failed: readonly string[]): string[] => {
  const times = new Map<string, number>();
  for (const line of failed) {
    times.set(line, (times.get(line) ?? 0) + 1);
  }
  return [...times].map(([line, n]) => (n > 1 ? `${line} ×${n}` : line));
};

/**
 * A source's board, read once per pass. Null when it could not be read:
 * gone (deleted) or unsure (any other failure) are told apart, so a bad
 * connection never cleans anything up.
 */
const boardOf = async (
  source: LocalDeliverable,
  boards: Map<string, Board | null>,
  gone: Gone,
  failed: string[]
): Promise<Board | null> => {
  const known = boards.get(source.boardId);
  if (known !== undefined) {
    return known;
  }
  const board = await readPostBoard(source.boardId).catch((error: unknown) => {
    const reason = reasonOf(error);
    if (reason === BOARD_GONE) {
      gone.boards.add(source.boardId);
    } else {
      gone.unsure.add(source.boardId);
      failed.push(`${source.label} (${reason})`);
    }
    return null;
  });
  boards.set(source.boardId, board);
  return board;
};

/** A source's items on its board, each marked live; a missing frame noted. */
const liveItemsOf = (
  source: LocalDeliverable,
  board: Board,
  pass: { failed: string[]; gone: Gone; now: number; record: DeliverableRecord }
): BoardItem[] => {
  const items = itemsFor(source, board);
  for (const item of items) {
    pass.gone.live.add(sourceKey(source.boardId, item.id));
  }
  if (items.length > 0) {
    return items;
  }
  if (source.itemId) {
    const key = sourceKey(source.boardId, source.itemId);
    noteMissing(
      pass.record,
      pass.gone,
      source.boardId,
      source.itemId,
      key,
      pass.now
    );
  } else {
    pass.failed.push(`${source.label} (no frames on its board)`);
  }
  return [];
};

export const exportDeliverables = async (
  sync: KitSyncBridge,
  kit: BrandKit,
  folder: string,
  localByName: Map<string, KitSyncFile>,
  record: DeliverableRecord
): Promise<{ failed: string[]; lines: string[] }> => {
  const [fresh, sharing, stationery, files] = await Promise.all([
    brandKitsApi.get(kit.id),
    brandSharingApi.load(kit.id),
    clientBrandsApi.stationery(kit.id),
    // Not reachable: null, and nothing is printed again for being missing.
    printOrdersApi.files(kit.id).catch(() => null),
  ]);
  const online = files
    ? new Map(files.map((file) => [file.source, file]))
    : null;
  const importedBoards = new Set(
    Object.values(record.imports).map(({ boardId }) => boardId)
  );
  const sources = allSources(
    fresh.resolvedDoc.deliverables ?? [],
    sharing.decks
  ).filter((source) => !importedBoards.has(source.boardId));
  const boards = new Map<string, Board | null>();
  const gone = emptyGone();
  const now = Date.now();
  const lines: string[] = [];
  const failed: string[] = [];
  for (const source of sources) {
    // biome-ignore lint/performance/noAwaitInLoops: keep one board's export in memory at a time
    const board = await boardOf(source, boards, gone, failed);
    if (!board) {
      continue;
    }
    const items = liveItemsOf(source, board, { failed, gone, now, record });
    for (const item of items) {
      // biome-ignore lint/performance/noAwaitInLoops: keep one artwork at a time to bound PDF memory
      const result = await exportOne(
        sync,
        kit.id,
        folder,
        source,
        item,
        board,
        localByName,
        record,
        online
      );
      if (result.line) {
        lines.push(result.line);
      }
      if (result.failed) {
        failed.push(result.failed);
      }
    }
  }
  for (const item of stationery) {
    if (item.design) {
      gone.live.add(`stationery:${item.id}`);
    }
  }
  const cleaned = sync.parts
    ? await cleanUp(sync.parts, folder, record, gone, importedBoards)
    : { failed: [], lines: [] };
  lines.push(...cleaned.lines);
  failed.push(...cleaned.failed);
  const savedStationery = await exportStationery(
    sync,
    fresh,
    folder,
    stationery,
    localByName,
    record
  );
  return {
    failed: counted([...failed, ...savedStationery.failed]),
    lines: [...lines, ...savedStationery.lines],
  };
};
