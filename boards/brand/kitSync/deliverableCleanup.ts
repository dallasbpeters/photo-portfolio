import { frameRefsApi } from "../../../services/frameRefsApi";
import { type DeliverableRecord, PART } from "./deliverableRecord";

/**
 * What a Deliverables pass learned about designs that are gone, and the
 * clean-up that follows (exportDeliverables.ts):
 *
 * - A board that no longer exists: its designs come off the kit and the
 *   client page at once. A deleted board has no undo.
 * - A frame gone from its board: noted, and taken off only after GRACE_MS,
 *   since a delete in the editor is an undo away. Back in time, it is kept.
 * - A file in the folder whose design is no longer the kit's (deleted,
 *   taken off the kit, or moved, and so written again under its new
 *   board): moved to the Trash, never deleted outright.
 *
 * The server decides what is really gone (frameRefs.ts forgetMissing), so
 * a stale or mistaken pass can never take off a frame that is still there.
 */

/** How long a missing frame is waited for before it is let go. */
export const GRACE_MS = 60 * 60 * 1000;

export interface Gone {
  /** Boards the kit names that no longer exist. */
  boards: Set<string>;
  /** Missing frames past their grace, by board. */
  items: Map<string, string[]>;
  /** Every design still the kit's, by source; a file of one is kept. */
  live: Set<string>;
  /** Boards that could not be read for another reason: nothing of theirs is touched. */
  unsure: Set<string>;
}

export const emptyGone = (): Gone => ({
  boards: new Set(),
  items: new Map(),
  live: new Set(),
  unsure: new Set(),
});

/**
 * A frame the kit names is not on its board: true once it has been missing
 * past the grace. Until then it counts as live.
 */
export const noteMissing = (
  record: DeliverableRecord,
  gone: Gone,
  boardId: string,
  itemId: string,
  key: string,
  now: number
): boolean => {
  record.missing[key] ??= new Date(now).toISOString();
  if (now - Date.parse(record.missing[key]) < GRACE_MS) {
    gone.live.add(key);
    return false;
  }
  gone.items.set(boardId, [...(gone.items.get(boardId) ?? []), itemId]);
  return true;
};

/** The board of an export's source ("<board>:<item>"); null for stationery. */
const boardOf = (source: string): string | null =>
  source.startsWith("stationery:") ? null : (source.split(":")[0] ?? null);

interface Said {
  failed: string[];
  lines: string[];
}

const why = (error: unknown) =>
  error instanceof Error ? error.message : "no answer";

const forgotLine = (n: number) =>
  n
    ? `Took ${n} deleted design${n === 1 ? "" : "s"} off the kit`
    : "Took a deleted board's designs off the kit";

/** Not forgotten this pass: its files and its wait are kept for the next. */
const keepWaiting = (gone: Gone, boardId: string, itemIds: string[]) => {
  for (const itemId of itemIds) {
    gone.live.add(`${boardId}:${itemId}`);
  }
  if (itemIds.length === 0) {
    gone.unsure.add(boardId);
  }
};

/** Takes the gone designs off the kit, as the server finds them gone. */
const forgetGone = async (
  record: DeliverableRecord,
  gone: Gone,
  said: Said
): Promise<void> => {
  const forget: [string, string[]][] = [
    ...[...gone.boards].map((id): [string, string[]] => [id, []]),
    ...gone.items,
  ];
  for (const [boardId, itemIds] of forget) {
    try {
      // biome-ignore lint/performance/noAwaitInLoops: one board at a time
      const { decks, kits } = await frameRefsApi.forget(boardId, itemIds);
      for (const itemId of itemIds) {
        delete record.missing[`${boardId}:${itemId}`];
      }
      if (decks + kits > 0) {
        said.lines.push(forgotLine(itemIds.length));
      }
    } catch (error) {
      // Tried again next pass; until then its file and its wait are kept.
      keepWaiting(gone, boardId, itemIds);
      said.failed.push(
        `Couldn't take a deleted design off the kit (${why(error)})`
      );
    }
  }
  // A frame back on its board, or no longer the kit's, is not waited for.
  for (const key of Object.keys(record.missing)) {
    if (!gone.live.has(key)) {
      delete record.missing[key];
    }
  }
};

/** Moves the files of designs that are no longer the kit's to the Trash. */
const trashOrphans = async (
  remove: NonNullable<KitSyncParts["remove"]>,
  folder: string,
  record: DeliverableRecord,
  gone: Gone,
  importedBoards: ReadonlySet<string>,
  said: Said
): Promise<void> => {
  for (const [name, entry] of Object.entries(record.exports)) {
    const board = boardOf(entry.source);
    const keep =
      gone.live.has(entry.source) ||
      (board !== null && (gone.unsure.has(board) || importedBoards.has(board)));
    if (keep) {
      continue;
    }
    try {
      // biome-ignore lint/performance/noAwaitInLoops: one file at a time
      await remove(folder, PART, name);
      delete record.exports[name];
      said.lines.push(`Moved ${name} to the Trash: its design is gone`);
    } catch (error) {
      said.failed.push(
        `${name} (couldn't move it to the Trash: ${why(error)})`
      );
    }
  }
};

export const cleanUp = async (
  parts: KitSyncParts,
  folder: string,
  record: DeliverableRecord,
  gone: Gone,
  /** Boards whose PDFs were added to a canvas: theirs are never exports. */
  importedBoards: ReadonlySet<string>
): Promise<Said> => {
  const said: Said = { failed: [], lines: [] };
  await forgetGone(record, gone, said);
  // Older desktop builds cannot move a file to the Trash: the files stay.
  if (parts.remove) {
    await trashOrphans(
      parts.remove,
      folder,
      record,
      gone,
      importedBoards,
      said
    );
  }
  return said;
};
