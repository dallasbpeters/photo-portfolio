import { useState } from "react";
import { toast } from "sonner";
import { renderFrameAt } from "../../boards/io/frameRender";
import { makeVideo } from "../../boards/io/videoExport";
import type { BoardItem } from "../../types";

/**
 * A video post as an MP4: its frame drawn with the words it has now, made
 * into a short vertical video with its sound track (boards/io/videoExport).
 * `progress` is 0–100 while it is being made, else null.
 */
export const usePostVideo = () => {
  const [progress, setProgress] = useState<number | null>(null);

  const make = async (
    frame: BoardItem,
    items: BoardItem[],
    sound: string | undefined
  ): Promise<Blob | null> => {
    setProgress(0);
    try {
      // Drawn at twice its size, so the 1080 × 1920 video is sharp.
      const picture = await renderFrameAt(frame, items, 2);
      return await makeVideo({
        onProgress: (share) => setProgress(Math.round(share * 100)),
        picture,
        sound,
      });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't make the video");
      return null;
    } finally {
      setProgress(null);
    }
  };

  return { make, progress };
};
