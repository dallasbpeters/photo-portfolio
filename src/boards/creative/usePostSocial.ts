import { useState } from "react";
import { AD_SIZES, sizeOfTitle } from "../../../config/adLayout";
import type { SocialPost, SocialPostRequest } from "../../../config/socialPost";
import { portfolioService } from "../../services/portfolioService";
import { socialPostsApi } from "../../services/socialPostService";
import type { BoardItem } from "../../types";
import { socialPackFiles } from "../io/socialPack";

/**
 * Posting a frame: draw it at the size each chosen network gets, put each
 * picture in the public store (Zernio fetches it from there), then send.
 */

export type PostStep =
  | { kind: "idle" }
  | { done: number; kind: "drawing" | "uploading"; total: number }
  | { kind: "sending" };

/** One account to post to, at one size (and, for a pin, on one board). */
export interface PostChoice {
  accountId: string;
  boardId?: string;
  network: string;
  sizeId: string;
}

export const usePostSocial = ({
  boardId,
  frame,
  items,
}: {
  boardId: string | undefined;
  frame: BoardItem;
  items: BoardItem[];
}) => {
  const [step, setStep] = useState<PostStep>({ kind: "idle" });

  const post = async (
    choices: PostChoice[],
    caption: string,
    scheduledFor: string | null
  ): Promise<SocialPost[]> => {
    if (!boardId) {
      throw new Error("Save the board first");
    }
    try {
      const own = sizeOfTitle(frame.body);
      const wanted = new Set(choices.map((c) => c.sizeId));
      // The frame's own size is always drawn; the others are copies.
      const sizes = AD_SIZES.filter(
        (s) => wanted.has(s.id) && s.id !== own?.id
      );
      const out = await socialPackFiles(items, frame.id, sizes, (done, total) =>
        setStep({ done, kind: "drawing", total })
      );
      const files = out.files.filter((f) => wanted.has(f.sizeId));
      if (files.length < wanted.size) {
        throw new Error("Some sizes couldn't be drawn");
      }
      const urls = new Map<string, string>();
      setStep({ done: 0, kind: "uploading", total: files.length });
      await Promise.all(
        files.map(async (file) => {
          const { url } = await portfolioService.uploadImageFile(
            new File([file.bytes], file.name.replace("/", "-"), {
              type: "image/png",
            }),
            undefined,
            "boards/packs"
          );
          urls.set(file.sizeId, url);
          setStep((now) =>
            now.kind === "uploading" ? { ...now, done: now.done + 1 } : now
          );
        })
      );
      setStep({ kind: "sending" });
      const request: SocialPostRequest = {
        caption,
        items: choices.map((c) => ({
          ...c,
          imageUrl: urls.get(c.sizeId) ?? "",
        })),
        scheduledFor,
      };
      const { posts } = await socialPostsApi.send(boardId, frame.id, request);
      return posts;
    } finally {
      setStep({ kind: "idle" });
    }
  };

  return { post, step };
};
