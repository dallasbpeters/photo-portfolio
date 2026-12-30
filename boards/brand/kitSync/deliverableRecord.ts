/** What the Deliverables folder's manifest remembers, and the names it gives. */

export const PART: KitSyncPart = "Deliverables";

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
   * Designs whose frame is gone from its board, by source, with when that
   * was first seen. Kept an hour, in case it was an undo away, before the
   * design is taken off the kit and its file goes to the Trash.
   */
  missing: Record<string, string>;
  /**
   * New PDFs found in the folder, waiting for you to choose: added to a
   * canvas or ignored. Nothing is put on a canvas by itself.
   */
  waiting: Record<string, { sha: string }>;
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

export const recordOf = (value: unknown): DeliverableRecord => {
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
    missing: Object.fromEntries(
      Object.entries(record.missing ?? {}).filter(
        ([, at]) => typeof at === "string"
      )
    ),
    waiting: shasOf(record.waiting),
  };
};

export const sourceKey = (boardId: string, itemId: string) =>
  `${boardId}:${itemId}`;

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
