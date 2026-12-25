import { useEffect, useState } from "react";
import { isWordsLayer, renderFrameAt } from "../../../boards/io/frameRender";
import type { BoardItem } from "../../../types";

/**
 * A frame's words alone, on a clear picture, to lay over a shot's clip:
 * what the video will show, sharp, without asking a model to draw them.
 * Drawn again when the words change.
 */
export const useWordsOverlay = (
  frame: BoardItem | undefined,
  items: BoardItem[]
): string | null => {
  const [url, setUrl] = useState<string | null>(null);
  const words = frame
    ? items
        .filter((i) => isWordsLayer(i))
        .map((i) => `${i.id}:${i.body ?? ""}`)
        .join("|")
    : "";
  // biome-ignore lint/correctness/useExhaustiveDependencies: drawn again only when the frame or its words change, not on every board poll.
  useEffect(() => {
    if (!frame) {
      return;
    }
    let made: string | null = null;
    let live = true;
    renderFrameAt(frame, items, 1, [], isWordsLayer)
      .then((png) => {
        made = URL.createObjectURL(png);
        if (live) {
          setUrl(made);
        }
      })
      .catch(() => {
        if (live) {
          setUrl(null);
        }
      });
    return () => {
      live = false;
      if (made) {
        URL.revokeObjectURL(made);
      }
    };
  }, [frame?.id, frame?.width, frame?.height, words]);
  return url;
};
