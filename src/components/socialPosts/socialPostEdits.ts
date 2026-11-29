import { containedBy } from "../../../config/graph.js";
import {
  type GuidePost,
  MAX_CAPTION,
  postKey,
} from "../../../config/guideSocialPosts.js";
import { brandKitsApi } from "../../services/brandKitService";
import { boardsApi } from "../../services/portfolioService";
import type { BoardItem } from "../../types";

/**
 * The Social posts manager's changes (SocialPostsPage), as plain functions:
 * a kit's list of posts edited one post at a time, and a frame's words
 * edited on its board. Every save reads the kit or board fresh first, since
 * each save replaces the whole list, and a stale copy drops what was saved
 * since.
 */

/** The list with one post replaced, by its key; a duplicate of another merges. */
export const withPost = (
  posts: GuidePost[],
  was: GuidePost,
  next: GuidePost
): GuidePost[] => {
  const from = postKey(was);
  const to = postKey(next);
  const kept = posts.filter((p) => postKey(p) !== from && postKey(p) !== to);
  const at = posts.findIndex((p) => postKey(p) === from);
  const clean: GuidePost = {
    boardId: next.boardId,
    frameId: next.frameId,
    platform: next.platform,
    ...(next.caption?.trim()
      ? { caption: next.caption.trim().slice(0, MAX_CAPTION) }
      : {}),
  };
  const place = Math.max(0, Math.min(at < 0 ? kept.length : at, kept.length));
  return [...kept.slice(0, place), clean, ...kept.slice(place)];
};

export const withoutPost = (posts: GuidePost[], post: GuidePost) =>
  posts.filter((p) => postKey(p) !== postKey(post));

/** Saves the kit's posts as `change` makes them, onto the kit as it is now. */
export const saveSocialPosts = async (
  kitId: string,
  change: (posts: GuidePost[]) => GuidePost[]
) => {
  const fresh = await brandKitsApi.get(kitId);
  return await brandKitsApi.save(kitId, {
    ...fresh.doc,
    socialPosts: change(fresh.doc.socialPosts),
  });
};

/** A line of words on a frame: a text layer a client can rewrite. */
export interface FrameWords {
  body: string;
  id: string;
}

/** In reading order: top to bottom, then left to right. */
const reading = (a: BoardItem, b: BoardItem) => a.y - b.y || a.x - b.x;

/** The frame's text layers, in reading order. */
export const frameWords = (
  frame: BoardItem,
  items: BoardItem[]
): FrameWords[] =>
  containedBy(frame, items)
    .filter((i) => i.kind === "text" || i.kind === "note")
    .sort(reading)
    .map((i) => ({ body: i.body ?? "", id: i.id }));

/** The board's items with these layers' words changed; the rest as they are. */
export const withWords = (
  items: BoardItem[],
  edits: ReadonlyMap<string, string>
): BoardItem[] =>
  items.map((item) => {
    const body = edits.get(item.id);
    return body === undefined || body === item.body ? item : { ...item, body };
  });

/**
 * Saves new words onto the frame's board: read fresh, changed, and sent
 * whole (the board save replaces every item), with the time it was read, so
 * a newer save is never overwritten.
 */
export const saveFrameWords = async (
  boardId: string,
  edits: ReadonlyMap<string, string>
) => {
  const board = await boardsApi.get(boardId);
  return await boardsApi.update(boardId, {
    baseUpdatedAt: board.updatedAt,
    items: withWords(board.items ?? [], edits),
  });
};
