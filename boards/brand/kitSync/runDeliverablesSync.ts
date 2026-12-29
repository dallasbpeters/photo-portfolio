import { makePdfDesign } from "../../../components/client/makeCanvasDesign";
import type { BrandKit } from "../../../services/brandKitService";
import { boardsApi } from "../../../services/portfolioService";
import { printOrdersApi } from "../../../services/printOrdersApi";
import { type DeliverableRecord, PART, recordOf } from "./deliverableRecord";
import { exportDeliverables } from "./exportDeliverables";
import { folderOf } from "./runKitSync";
import { PartSyncError } from "./runPart";

const PDF = /\.pdf$/i;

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
