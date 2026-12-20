import type { GuidePost } from "../../../config/guideSocialPosts.js";
import { isWordsLayer, renderFrameAt } from "../../boards/io/frameRender";
import type { BoardItem } from "../../types";

/**
 * A video post's MP4, the one both Video and Post use: its shots' clips
 * in order with the frame's words over them, when its shots have clips;
 * otherwise the frame itself, moving slowly. Its sound track under it.
 */
export const postVideoBlob = async (
  frame: BoardItem,
  items: BoardItem[],
  post: GuidePost,
  onProgress?: (share: number) => void
): Promise<Blob> => {
  const { makeShotsVideo, makeVideo } = await import(
    "../../boards/io/videoExport"
  );
  const clips = (post.shots ?? [])
    .map((shot) => shot.clip)
    .filter((clip): clip is string => Boolean(clip));
  if (clips.length > 0) {
    return makeShotsVideo({
      clips,
      onProgress,
      sound: post.sound,
      words: await renderFrameAt(frame, items, 2, [], isWordsLayer),
    });
  }
  return makeVideo({
    onProgress,
    picture: await renderFrameAt(frame, items, 2),
    sound: post.sound,
  });
};
