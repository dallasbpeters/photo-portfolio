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

export const useShotClip = (boardId: string, items: BoardItem[]) => {
  const [status, setStatus] = useState<ReadonlyMap<string, string>>(new Map());
  const say = (id: string, line: string | null) =>
    setStatus((now) => {
      const next = new Map(now);
      if (line === null) {
        next.delete(id);
      } else {
        next.set(id, line);
      }
      return next;
    });

  const make = async (shot: PostShot): Promise<string> => {
    const frame = items.find((i) => i.id === shot.frameId);
    if (!frame) {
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
    say(shot.id, "Drawing the picture…");
    try {
      // A brand image is already in the store; a frame is drawn first.
      const image = shot.imageUrl ?? (await frameStill(frame, items));
      say(shot.id, "Sent to the model…");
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
          onProgress: ({ queuePosition, status: state }) =>
            say(
              shot.id,
              state === "IN_QUEUE" && queuePosition !== null
                ? `Queued · ${queuePosition}`
                : "Making the clip… (a few minutes)"
            ),
        }
      );
    } finally {
      say(shot.id, null);
    }
  };

  return { make, status };
};
