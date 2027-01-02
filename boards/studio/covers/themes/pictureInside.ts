import { COVER_SIZES } from "../../../../config/coverScene";
import { nearestShape } from "../../../../config/coverShapes";
import type { BoardItem } from "../../../../types";
import { coverBlob } from "../coverFiles";
import type { MadeCover } from "../madeCovers";
import type { PictureInside } from "../useCoverChange";
import {
  type CoverDesign,
  layoutIn,
  storePicture,
  themeById,
} from "./coverDesign";
import { slotOf } from "./coverThemes";
import { cutOut } from "./cutOut";
import type { ThemeBrand } from "./themeBrand";
import { pictureColors } from "./themeColors";

/**
 * Changing the picture inside a cover with words: only the picture goes to
 * the model, and what comes back takes its place among the same layers.
 */

/**
 * A drawn object without its ground, so it stands on the cover's own. Where
 * that can't be done the picture is paid for all the same, and is used as it
 * came.
 */
export const withoutGround = async (
  drawn: Pick<MadeCover, "height" | "url" | "width">,
  inside: boolean
): Promise<string> => {
  try {
    const alone = await cutOut(
      await coverBlob({ ...drawn, asked: "", prompt: "", scene: "" }),
      inside
    );
    return alone ? await storePicture(alone, "cover-cutout.png") : drawn.url;
  } catch (e) {
    console.warn("[covers] kept the picture's ground", e);
    return drawn.url;
  }
};

/** A cut-out back on a plain ground: a model makes of a clear one what it likes. */
const onGround = async (url: string, color: string): Promise<string> => {
  const blob = await coverBlob({
    asked: "",
    height: 0,
    prompt: "",
    scene: "",
    url,
    width: 0,
  });
  const picture = await createImageBitmap(blob);
  const canvas = document.createElement("canvas");
  // Room around it, so there is a ground to find again.
  const room = Math.round(Math.max(picture.width, picture.height) * 0.06);
  canvas.width = picture.width + room * 2;
  canvas.height = picture.height + room * 2;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return url;
  }
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(picture, room, room);
  const file = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png")
  );
  return file ? await storePicture(file, "cover-picture.png") : url;
};

/** Whether a cover with words has a picture of its own to change. */
export const hasPictureInside = (cover: MadeCover): boolean =>
  Boolean(cover.design?.image);

export const pictureInside = (
  cover: MadeCover,
  {
    brand,
    layers: all,
    save,
  }: {
    brand: ThemeBrand | null;
    /** The cover's frame and its layers. */
    layers: BoardItem[];
    save: (
      design: CoverDesign,
      layers: BoardItem[],
      frame: BoardItem,
      size: string | undefined
    ) => Promise<MadeCover>;
  }
): PictureInside | null => {
  const { design } = cover;
  const theme = themeById(design?.theme ?? null);
  const frame = all.find((item) => item.kind === "frame");
  const held = all.find((item) => slotOf(item) === "image" && item.imageUrl);
  const url = held?.imageUrl;
  if (!(design && theme && brand && frame && held && url)) {
    return null;
  }
  const alone = layoutIn(theme, design.layout).picture !== "photo";
  const { ground } = pictureColors(brand, design.tone, {
    alone,
    inks: theme.inks,
  });
  return {
    finish: async (answer) => {
      const image = alone
        ? await withoutGround(answer, theme.inks === 1)
        : answer.url;
      const next = all.map((item) =>
        item.imageUrl === url
          ? { ...item, imageUrl: image, thumbUrl: image }
          : item
      );
      const made = await save(
        { ...design, edited: design.edited ? next : undefined, image },
        next.filter((item) => item !== frame),
        frame,
        cover.size
      );
      return { ...made, asked: cover.asked };
    },
    note: alone
      ? `Keep the ground behind it one flat ${ground}, with nothing else on it.`
      : "",
    picture: async () => {
      if (!alone) {
        return url;
      }
      try {
        return await onGround(url, ground);
      } catch {
        // A vector drawing kept its own ground, and can't be drawn on here.
        return url;
      }
    },
    size: nearestShape(COVER_SIZES, { h: held.height, w: held.width }),
  };
};
