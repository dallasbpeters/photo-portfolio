import { useState } from "react";
import { toast } from "sonner";
import type { GuidePost } from "../../../config/guideSocialPosts.js";
import type { BoardItem } from "../../types";
import { postVideoBlob } from "./postVideoBlob";

/**
 * A video post as an MP4 (postVideoBlob): its shots' clips with its words
 * over them, or its frame moving, with its sound track.
 * `progress` is 0–100 while it is being made, else null.
 */
export const usePostVideo = () => {
  const [progress, setProgress] = useState<number | null>(null);

  const make = async (
    frame: BoardItem,
    items: BoardItem[],
    post: GuidePost
  ): Promise<Blob | null> => {
    setProgress(0);
    try {
      // Its shots' clips when they have them, else the frame moving.
      return await postVideoBlob(frame, items, post, (share) =>
        setProgress(Math.round(share * 100))
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't make the video");
      return null;
    } finally {
      setProgress(null);
    }
  };

  return { make, progress };
};
