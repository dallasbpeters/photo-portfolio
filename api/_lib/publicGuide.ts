import { markedLinesOf } from "../../config/brandMarks.js";
import { shownPosts } from "../../config/guideSocialPosts.js";
import { kitForSlug } from "../../config/kitSlug.js";
import { type BrandKitDto, loadKits } from "./brandKitStore.js";
import { type CollectionItemRow, rowToItemDto } from "./collections.js";
import type { getSql } from "./db.js";
import { readBoard } from "./socialClient.js";

/**
 * A brand guide anyone can read, at /brand/<slug>, for kits switched to a
 * public guide (doc.publicGuide, off by default).
 *
 * Only what the guide shows goes out. The kit's references (dated notes,
 * decisions and call notes), its website scans and its licensed sound tracks
 * stay admin-only, and so do comments, which live in their own table and are
 * never sent here. The
 * parent's id is dropped too: a public reader has nothing to do with it.
 */

type Sql = ReturnType<typeof getSql>;

export const publicGuideKit = async (
  sql: Sql,
  param: string
): Promise<BrandKitDto | null> => {
  const kit = kitForSlug(await loadKits(sql), param);
  if (!kit?.doc.publicGuide) {
    return null;
  }
  // Licensed music is for the kit's clients, not the public: its files
  // are paid for per brand.
  const shown = {
    ...kit.resolvedDoc,
    references: [],
    scans: [],
    socialPosts: shownPosts(kit.resolvedDoc.socialPosts),
    sounds: [],
  };
  return {
    ...kit,
    doc: shown,
    inherited: [],
    parentId: null,
    resolvedDoc: shown,
  };
};

/**
 * A kit as the clients it is shared with get it (clientBrands.ts): what the
 * guide shows, with the licensed music, which is theirs. The references are
 * the studio's own notes and stay here, but for the lines in them that fill
 * the stationery ("EMAIL: hello@example.com").
 */
export const clientKitOf = (kit: BrandKitDto): BrandKitDto => {
  const marks = kit.resolvedDoc.references
    .map((reference) => markedLinesOf(reference.body))
    .filter(Boolean)
    .join("\n");
  const shown = {
    ...kit.resolvedDoc,
    references: marks
      ? [{ body: marks, date: "", id: "marks", source: "", title: "" }]
      : [],
    scans: [],
    socialPosts: shownPosts(kit.resolvedDoc.socialPosts),
  };
  return {
    ...kit,
    doc: shown,
    inherited: [],
    parentId: null,
    resolvedDoc: shown,
  };
};

interface Box {
  config?: { frame?: string } | null;
  height: number;
  id: string;
  width: number;
  x: number;
  y: number;
}

/** Whether an item is drawn on a frame: held by it, or its middle inside it. */
const inside = (item: Box, frame: Box) => {
  if (item.config?.frame === frame.id) {
    return true;
  }
  const cx = item.x + item.width / 2;
  const cy = item.y + item.height / 2;
  return (
    cx >= frame.x &&
    cx <= frame.x + frame.width &&
    cy >= frame.y &&
    cy <= frame.y + frame.height
  );
};

/**
 * A board for a public guide's reader. The guide draws its posts, its cover
 * and section pictures and its guideline pages from boards, and boards are
 * private: without this a reader with no sign-in saw none of them. Only a
 * board the public kit points to is served, and of it only the frames and
 * items the kit points to, with what sits on those frames.
 */
export const publicGuideBoard = async (
  sql: Sql,
  param: string,
  boardId: string
) => {
  const kit = await publicGuideKit(sql, param);
  return kit ? await boardForKit(sql, kit, boardId) : null;
};

/** What a kit points to on one board, for a reader of its guide. */
export const boardForKit = async (
  sql: Sql,
  kit: BrandKitDto,
  boardId: string
) => {
  // Every id the kit's own document names: its posts', slots' and pages'.
  const named = JSON.stringify(kit.doc);
  if (!(boardId && named.includes(`"${boardId}"`))) {
    return null;
  }
  const board = await readBoard(sql, boardId);
  if (!board) {
    return null;
  }
  const items = board.items as Box[];
  const chosen = items.filter((item) => named.includes(`"${item.id}"`));
  if (chosen.length === 0) {
    return null;
  }
  const ids = new Set(chosen.map((item) => item.id));
  return {
    ...board,
    items: items.filter(
      (item) => ids.has(item.id) || chosen.some((frame) => inside(item, frame))
    ),
  };
};

/**
 * The kit's linked library collection, for a public guide's Imagery: its
 * pictures only. A collection is admin-only otherwise, so a reader with no
 * sign-in saw no imagery.
 */
export const publicGuideCollection = async (sql: Sql, param: string) => {
  const kit = await publicGuideKit(sql, param);
  const id = kit?.doc.libraryCollectionId;
  if (!id) {
    return null;
  }
  const rows = (await sql`
    SELECT id, url, kind, width, height, title, alt, sort_order, created_at
    FROM collection_items WHERE collection_id = ${id}
    ORDER BY sort_order, created_at
  `) as CollectionItemRow[];
  return { id, items: rows.map(rowToItemDto) };
};
