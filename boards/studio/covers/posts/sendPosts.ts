import { saveSocialPosts } from "../../../../components/socialPosts/socialPostEdits";
import type {
  GuidePlatform,
  GuidePost,
} from "../../../../config/guideSocialPosts";
import { boardsApi } from "../../../../services/portfolioService";
import type { Board } from "../../../../types";
import { type CoverFrame, placedAt } from "./coverFrames";

/**
 * Covers onto a brand's Social posts page. A post there is a frame on a
 * board, so the frames go on one board of the brand's own, and the posts
 * that show them are drafts: on the owner's page and nowhere else, until the
 * owner says so. Nothing is sent to an account from here.
 */

export interface PostToSend extends CoverFrame {
  kind: GuidePlatform;
}

const GAP = 160;

/** The one board a brand's covers go on, by its name. */
export const coversBoardTitle = (kitName: string): string =>
  `${kitName} covers, posts`;

const boardFor = async (kitName: string): Promise<Board> => {
  const title = coversBoardTitle(kitName);
  const known = (await boardsApi.list()).find((board) => board.title === title);
  return known ? await boardsApi.get(known.id) : await boardsApi.create(title);
};

/** Puts the frames in a row under what is on the board. */
const placeFrames = async (board: Board, posts: readonly PostToSend[]) => {
  const items = board.items ?? [];
  const foot = Math.max(0, ...items.map((item) => item.y + item.height));
  const top = items.length > 0 ? foot + GAP : GAP;
  let left = GAP;
  let z = Math.max(0, ...items.map((item) => item.z)) + 1;
  const added = posts.flatMap(({ frame, layers }) => {
    // Kept out of the board a client's link opens (api/_lib/ownerFrames.ts).
    const own = { ...frame, config: { ...frame.config, ownerOnly: true } };
    const placed = placedAt({ frame: own, layers }, left, top, z);
    left += frame.width + GAP;
    z = Math.max(...placed.map((item) => item.z)) + 1;
    return placed;
  });
  await boardsApi.update(board.id, {
    baseUpdatedAt: board.updatedAt,
    items: [...items, ...added],
    wires: board.wires,
  });
};

export const sendPosts = async (
  kit: { id: string; name: string },
  posts: readonly PostToSend[]
): Promise<void> => {
  const board = await boardFor(kit.name);
  await placeFrames(board, posts);
  await saveSocialPosts(kit.id, (all) => [
    ...all,
    ...posts.map(
      ({ frame, kind }): GuidePost => ({
        boardId: board.id,
        draft: true,
        frameId: frame.id,
        platform: kind,
      })
    ),
  ]);
};
