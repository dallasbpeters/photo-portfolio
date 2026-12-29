import { makePdfDesign } from "../../../components/client/makeCanvasDesign";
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
import { boardsApi } from "../../../services/portfolioService";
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
import { safeName } from "./plan";
import { folderOf } from "./runKitSync";
import { PartSyncError, reasonOf } from "./runPart";

const PART: KitSyncPart = "Deliverables";
const PDF = /\.pdf$/i;

export interface DeliverableRecord {
  canvasBoardId?: string;
  /**
   * `design` fingerprints what the file was made from, so an unchanged
   * frame is not printed again on every pass. `printed` marks a file
   * also kept online as the deliverable's print file (printOrdersApi).
   */
  exports: Record<
    string,
    { design?: string; printed?: boolean; sha: string; source: string }
  >;
  /** PDFs you chose to leave alone, at the bytes you saw. */
  ignored: Record<string, { sha: string }>;
  imports: Record<string, { boardId: string; sha: string }>;
  /**
   * New PDFs found in the folder, waiting for you to choose: added to a
   * canvas or ignored. Nothing is put on a canvas by itself.
   */
  waiting: Record<string, { sha: string }>;
}

interface LocalDeliverable {
  boardId: string;
  itemId: string | null;
  label: string;
}

const shasOf = (value: unknown): Record<string, { sha: string }> =>
  Object.fromEntries(
    Object.entries(value && typeof value === "object" ? value : {}).flatMap(
      ([name, entry]) =>
        entry && typeof entry === "object" && typeof entry.sha === "string"
          ? [[name, { sha: entry.sha as string }]]
          : []
    )
  );

const recordOf = (value: unknown): DeliverableRecord => {
  const record = (value ?? {}) as Partial<DeliverableRecord>;
  return {
    ...(typeof record.canvasBoardId === "string"
      ? { canvasBoardId: record.canvasBoardId }
      : {}),
    exports:
      record.exports && typeof record.exports === "object"
        ? { ...record.exports }
        : {},
    ignored: shasOf(record.ignored),
    imports: Object.fromEntries(
      Object.entries(record.imports ?? {}).flatMap(([name, entry]) => {
        if (
          entry &&
          typeof entry === "object" &&
          "sha" in entry &&
          typeof entry.sha === "string" &&
          "boardId" in entry &&
          typeof entry.boardId === "string"
        ) {
          return [[name, { boardId: entry.boardId, sha: entry.sha }]];
        }
        return [];
      })
    ),
    waiting: shasOf(record.waiting),
  };
};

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

const sourceKey = (boardId: string, itemId: string) => `${boardId}:${itemId}`;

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

/** The short id a copy of a print file is named with: "…-d9f34c5a.pdf". */
const COPY_ID = /-[\da-f]{8}(?=\.pdf$)/i;
const printKey = (name: string) => name.replace(COPY_ID, "").toLowerCase();

/**
 * The kit's own print files, by name. A PDF of that name in the folder is
 * one this app made, put there by an older pass or by hand: never a new
 * design. Imported, it came back as a copy with its crop marks.
 */
const printNamesOf = async (kitId: string): Promise<Set<string>> => {
  const files = await printOrdersApi.files(kitId).catch(() => []);
  return new Set(
    files.flatMap((file) => (file.name ? [printKey(file.name)] : []))
  );
};

/** New PDFs in the folder, put on the waiting list; none is imported. */
const queueLocalPdfs = async (
  kit: BrandKit,
  files: KitSyncFile[],
  record: DeliverableRecord
): Promise<{ failed: string[]; lines: string[] }> => {
  const printNames = await printNamesOf(kit.id);
  const lines: string[] = [];
  const failed: string[] = [];
  // The folder is one synced canvas. Older manifests did not record that
  // explicitly, so adopt the first imported board when continuing an older sync.
  record.canvasBoardId ??= Object.values(record.imports)[0]?.boardId;
  for (const file of files) {
    if (!PDF.test(file.name)) {
      continue;
    }
    // A file the sync wrote is never a new design, even when its bytes
    // changed on disk (Proton Drive rewrites files). Imported, it became a
    // canvas of its own and was never written again, so it kept a stale
    // print without its text. One imported that way is let go here, and the
    // export writes it fresh.
    if (record.exports[file.name]) {
      delete record.imports[file.name];
      continue;
    }
    if (printNames.has(printKey(file.name))) {
      continue;
    }
    const imported = record.imports[file.name];
    if (imported?.sha === file.sha) {
      continue;
    }
    const renamedImport = Object.entries(record.imports).find(
      ([name, entry]) => name !== file.name && entry.sha === file.sha
    );
    if (renamedImport) {
      const [oldName, entry] = renamedImport;
      delete record.imports[oldName];
      record.imports[file.name] = entry;
      lines.push(
        `Renamed ${oldName} to ${file.name}; kept its existing canvas design`
      );
      continue;
    }
    const renamedExport = Object.entries(record.exports).find(
      ([name, entry]) => name !== file.name && entry.sha === file.sha
    );
    if (renamedExport) {
      const [oldName, entry] = renamedExport;
      delete record.exports[oldName];
      record.exports[file.name] = entry;
      continue;
    }
    if (
      record.ignored[file.name]?.sha === file.sha ||
      record.waiting[file.name]?.sha === file.sha
    ) {
      continue;
    }
    delete record.ignored[file.name];
    record.waiting[file.name] = { sha: file.sha };
    lines.push(
      `New PDF in ${kit.name}'s Deliverables: ${file.name}. Choose what to do with it under Sync brand kits.`
    );
  }
  // A waiting PDF taken out of the folder no longer waits.
  const here = new Set(files.map((file) => file.name));
  for (const name of Object.keys(record.waiting)) {
    if (!here.has(name)) {
      delete record.waiting[name];
    }
  }
  return { failed, lines };
};

/** Tells the Sync brand kits panel that the waiting PDFs changed. */
export const QUEUE_EVENT = "kit-sync:waiting";
const queueChanged = () => window.dispatchEvent(new Event(QUEUE_EVENT));

/** The PDFs in a kit's Deliverables folder that wait for your choice. */
export const waitingPdfs = async (
  sync: KitSyncBridge,
  kit: Pick<BrandKit, "name">
): Promise<string[]> => {
  if (!sync.parts) {
    return [];
  }
  const local = await sync.parts.list(folderOf(kit), PART);
  return Object.keys(recordOf(local.manifest).waiting).sort();
};

/** Puts a waiting PDF on the kit's synced canvas, its words editable. */
export const addWaitingPdf = async (
  sync: KitSyncBridge,
  kit: BrandKit,
  name: string
): Promise<string> => {
  const { parts } = sync;
  if (!parts) {
    throw new Error("Update the desktop app to sync canvas deliverables.");
  }
  const folder = folderOf(kit);
  const local = await parts.list(folder, PART);
  const record = recordOf(local.manifest);
  const file = local.files.find((one) => one.name === name);
  if (!file) {
    delete record.waiting[name];
    await parts.saveManifest(folder, PART, record);
    queueChanged();
    throw new Error(`${name} is no longer in the folder.`);
  }
  record.canvasBoardId ??= Object.values(record.imports)[0]?.boardId;
  await forgetDeletedCanvas(record);
  const content = await parts.read(folder, PART, name);
  const bytes = Uint8Array.from(atob(content), (character) =>
    character.charCodeAt(0)
  );
  const pdf = new File([bytes], name, { type: "application/pdf" });
  const { boardId } = await makePdfDesign(kit, pdf, {
    boardId: record.canvasBoardId,
    kind: "deliverable",
    maxPages: 100,
  });
  record.canvasBoardId = boardId;
  record.imports[name] = { boardId, sha: file.sha };
  delete record.waiting[name];
  await parts.saveManifest(folder, PART, record);
  queueChanged();
  return boardId;
};

/** Leaves a waiting PDF alone; it waits again only if it changes. */
export const ignoreWaitingPdf = async (
  sync: KitSyncBridge,
  kit: Pick<BrandKit, "name">,
  name: string
): Promise<void> => {
  const { parts } = sync;
  if (!parts) {
    return;
  }
  const folder = folderOf(kit);
  const local = await parts.list(folder, PART);
  const record = recordOf(local.manifest);
  const waiting = record.waiting[name];
  if (waiting) {
    record.ignored[name] = waiting;
    delete record.waiting[name];
    await parts.saveManifest(folder, PART, record);
  }
  queueChanged();
};

/**
 * The folder's canvas may have been deleted on the web. Imports into it
 * would then fail on every pass, so it is forgotten and the next import
 * starts a new canvas. Checked once per pass; a failed list keeps it.
 */
const checkedCanvas = new WeakSet<DeliverableRecord>();
const forgetDeletedCanvas = async (record: DeliverableRecord) => {
  const id = record.canvasBoardId;
  if (!id || checkedCanvas.has(record)) {
    return;
  }
  checkedCanvas.add(record);
  const boards = await boardsApi.list().catch(() => null);
  if (boards && !boards.some((board) => board.id === id)) {
    record.canvasBoardId = undefined;
  }
};

const itemsFor = (source: LocalDeliverable, board: Board): BoardItem[] => {
  const boardItems = board.items ?? [];
  if (!source.itemId) {
    return boardItems.filter((item) => item.kind === "frame");
  }
  const found = itemFor(board, source.itemId);
  return found ? [found] : [];
};

/**
 * The file a frame is written to. Two frames with one name (a card's two
 * drafts, both "Business Card 3 Front") wrote over each other on every
 * pass, so the one a name already belongs to keeps it and the other gets
 * its id added.
 */
export const uniqueName = (
  base: string,
  extension: string,
  source: string,
  itemId: string,
  record: DeliverableRecord
): string => {
  const name = `${base}.${extension}`;
  const owner = record.exports[name]?.source;
  // A PDF dropped in the folder is the client's: never written over.
  const theirs = !owner && Boolean(record.imports[name]);
  return (owner && owner !== source) || theirs
    ? `${base}-${itemId.slice(0, 8)}.${extension}`
    : name;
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

const exportDeliverables = async (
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
  const boards = new Map<string, Board>();
  const lines: string[] = [];
  const failed: string[] = [];
  for (const source of sources) {
    let board = boards.get(source.boardId);
    if (!board) {
      // biome-ignore lint/performance/noAwaitInLoops: keep one board's export in memory at a time
      board = await readPostBoard(source.boardId);
      boards.set(source.boardId, board);
    }
    const items = itemsFor(source, board);
    if (!items.length) {
      failed.push(`${source.label} (no matching canvas item)`);
      continue;
    }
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
  const savedStationery = await exportStationery(
    sync,
    fresh,
    folder,
    stationery,
    localByName,
    record
  );
  return {
    failed: [...failed, ...savedStationery.failed],
    lines: [...lines, ...savedStationery.lines],
  };
};

/**
 * Brand kit canvas deliverables are copied into a local Deliverables folder.
 * A new PDF dropped there waits for you (waitingPdfs): added to a canvas
 * through the PDF-to-canvas path, with its words editable, or ignored. App-written exports are tracked so they never
 * import themselves or overwrite a local edit.
 */
export const runDeliverablesSync = async (
  sync: KitSyncBridge,
  kit: BrandKit
): Promise<string[]> => {
  if (!sync.parts) {
    throw new PartSyncError(
      "Update the desktop app to sync canvas deliverables.",
      []
    );
  }
  const folder = folderOf(kit);
  const local = await sync.parts.list(folder, PART);
  const record = recordOf(local.manifest);
  const localByName = new Map(local.files.map((file) => [file.name, file]));
  let imported: { failed: string[]; lines: string[] };
  let exported: { failed: string[]; lines: string[] };
  try {
    imported = await queueLocalPdfs(kit, local.files, record);
    exported = await exportDeliverables(sync, kit, folder, localByName, record);
  } finally {
    // Saved even when a pass breaks: a file it wrote and did not record
    // would be read as a new PDF next time, and imported as a copy.
    await sync.parts.saveManifest(folder, PART, record);
  }
  if (imported.lines.length) {
    queueChanged();
  }
  const lines = [...imported.lines, ...exported.lines];
  const failed = [...imported.failed, ...exported.failed];
  if (failed.length) {
    throw new PartSyncError(`Couldn't sync ${failed.join(", ")}`, lines);
  }
  return lines;
};
