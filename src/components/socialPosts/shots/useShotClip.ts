import { useState } from "react";
import { missingVideoInputs } from "../../../../config/nodes/falVideoInputs.js";
import type { PostShot } from "../../../../config/postShots.js";
import { isWordsLayer, renderFrameAt } from "../../../boards/io/frameRender";
import { runClip } from "../../../boards/io/videoRun";
import { portfolioService } from "../../../services/portfolioService";
import type { BoardItem } from "../../../types";

/**
 * Makes one shot's clip: its frame drawn without its words (a video model
 * scrambles letters, and the words go back on top later), uploaded, and
 * sent to the shot's model with its prompt. Minutes, so each shot says
 * where it is: `status` by shot id, while it runs.
 */
/** The frame drawn without its words, put in the store the model reads. */
const frameStill = async (
  frame: BoardItem,
  items: BoardItem[]
): Promise<string> => {
  const still = await renderFrameAt(
    frame,
    items,
    1,
    [],
    (layer) => !isWordsLayer(layer)
  );
  const { url } = await portfolioService.uploadImageFile(
    new File([still], "shot.png", { type: "image/png" }),
    undefined,
    "boards/frames"
  );
  return url;
};

/** Where a shot's clip is: the step, when the run began, a queue place. */
export interface ShotProgress {
  /** fal's place in line, while queued. */
  queue: number | null;
  startedAt: number;
  step: "drawing" | "sending" | "queued" | "making" | "saving";
}

export const useShotClip = (boardId: string, items: BoardItem[]) => {
  const [status, setStatus] = useState<ReadonlyMap<string, ShotProgress>>(
    new Map()
  );
  // The last failure per shot, kept on the shot until it is tried again.
  const [errors, setErrors] = useState<ReadonlyMap<string, string>>(new Map());
  const withEntry = <T>(map: ReadonlyMap<string, T>, id: string, v?: T) => {
    const next = new Map(map);
    if (v === undefined) {
      next.delete(id);
    } else {
      next.set(id, v);
    }
    return next;
  };

  const make = async (shot: PostShot): Promise<string> => {
    const startedAt = Date.now();
    const say = (step: ShotProgress["step"], queue: number | null = null) =>
      setStatus((now) => withEntry(now, shot.id, { queue, startedAt, step }));
    setErrors((now) => withEntry(now, shot.id));
    say("drawing");
    try {
      const frame = items.find((i) => i.id === shot.frameId);
      if (!(frame || shot.imageUrl)) {
        throw new Error("That frame is no longer on the board.");
      }
      const prompt = shot.prompt.trim();
      const missing = missingVideoInputs(shot.model, {
        end: false,
        image: true,
        prompt: Boolean(prompt),
        references: 0,
        video: false,
      });
      if (missing.length > 0) {
        throw new Error(`This model needs ${missing.join(" and ")}.`);
      }
      // A brand image is already in the store; a frame is drawn first.
      const image =
        shot.imageUrl ?? (await frameStill(frame as BoardItem, items));
      say("sending");
      return await runClip(
        boardId,
        {
          // Stories and TikTok are vertical: asked for where the model takes it.
          aspect: "9:16",
          duration: shot.duration,
          inputs: { image },
          model: shot.model,
          prompt,
        },
        {
          onProgress: ({ queuePosition, status: state }) => {
            if (state === "IN_QUEUE") {
              say("queued", queuePosition);
            } else if (state === "COMPLETED") {
              say("saving");
            } else {
              say("making");
            }
          },
        }
      );
    } catch (e) {
      const message = e instanceof Error ? e.message : "The clip failed";
      setErrors((now) => withEntry(now, shot.id, message));
      throw e instanceof Error ? e : new Error(message);
    } finally {
      setStatus((now) => withEntry(now, shot.id));
    }
  };

  return { errors, make, status };
};
