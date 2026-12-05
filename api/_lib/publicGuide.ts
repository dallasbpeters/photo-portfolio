import { kitForSlug } from "../../config/kitSlug.js";
import { type BrandKitDto, loadKits } from "./brandKitStore.js";
import type { getSql } from "./db.js";
import { readBoard } from "./socialClient.js";

/**
 * A brand guide anyone can read, at /brand/<slug>, for kits switched to a
 * public guide (doc.publicGuide, off by default).
 *
 * Only what the guide shows goes out. The kit's references (dated notes,
 * decisions and call notes) and its website scans stay admin-only, and so do
 * comments, which live in their own table and are never sent here. The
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
  const shown = { ...kit.resolvedDoc, references: [], scans: [] };
  return {
    ...kit,
    doc: shown,
    inherited: [],
    parentId: null,
    resolvedDoc: shown,
  };
};

interface Box {
  height: number;
  id: string;
  width: number;
  x: number;
  y: number;
}

/** Whether an item's middle lies inside a frame: it is drawn on that frame. */
const inside = (item: Box, frame: Box) => {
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
 * A post's board for a public guide's reader: only when the guide is public
 * and the board holds one of its posts, and then only the posts' frames and
 * what sits on them. The guide draws each post from its board, and a board
 * is private, so without this a client saw no posts at all.
 */
export const publicGuideBoard = async (
  sql: Sql,
  param: string,
  boardId: string
) => {
  const kit = await publicGuideKit(sql, param);
  const frameIds = new Set(
    (kit?.doc.socialPosts ?? [])
      .filter((post) => post.boardId === boardId)
      .map((post) => post.frameId)
  );
  if (frameIds.size === 0) {
    return null;
  }
  const board = await readBoard(sql, boardId);
  if (!board) {
    return null;
  }
  const frames = (board.items as Box[]).filter((item) => frameIds.has(item.id));
  return {
    ...board,
    items: (board.items as Box[]).filter(
      (item) =>
        frameIds.has(item.id) || frames.some((frame) => inside(item, frame))
    ),
  };
};
