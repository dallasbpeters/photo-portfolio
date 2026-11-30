import type { RefObject } from "react";
import { toast } from "sonner";
import { BLANK_ITEM } from "../../components/admin/boardEditor/placement";
import { portfolioService } from "../../services/portfolioService";
import type { BoardItem } from "../../types";
import { newItemId } from "../io/newItemId";
import { recipeOf, type StudioRecipe } from "./types";

/**
 * A Studio picture on the board, kept with its recipe (the tool, its
 * settings, the size and the source picture) as `config.studio`, so "Edit
 * in the Studio" on its tool bar reopens it as it was made and Update puts
 * the new picture in its place. The frame editor's layers already worked
 * this way (creative/studioLayer.ts); a picture placed on the board was
 * dropped like any file and forgot how it was made.
 */

/** The longest side a new Studio picture is placed at on the board. */
const PLACED_SIDE = 480;

const sizeOfFile = (file: File): Promise<{ h: number; w: number }> =>
  new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({ h: img.naturalHeight || 1, w: img.naturalWidth || 1 });
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      resolve({ h: 1, w: 1 });
      URL.revokeObjectURL(url);
    };
    img.src = url;
  });

const upload = async (file: File): Promise<string> =>
  (await portfolioService.uploadImageFile(file, undefined, "boards/uploads"))
    .url;

/** A new board picture of the file, carrying the recipe that made it. */
export const studioPictureItem = async (
  file: File,
  recipe: StudioRecipe,
  at: { x: number; y: number },
  z: number
): Promise<BoardItem> => {
  const [url, size] = await Promise.all([upload(file), sizeOfFile(file)]);
  const scale = Math.min(1, PLACED_SIDE / Math.max(size.w, size.h));
  return {
    ...BLANK_ITEM,
    config: { studio: recipe },
    height: Math.max(1, Math.round(size.h * scale)),
    id: newItemId(),
    imageUrl: url,
    kind: "reference",
    thumbUrl: url,
    width: Math.max(1, Math.round(size.w * scale)),
    x: at.x,
    y: at.y,
    z,
  };
};

/**
 * The board picture remade: the new file in its place, its recipe updated.
 * The item keeps its id, place and size, so wires and frames still hold it.
 */
export const updatedStudioPicture = async (
  file: File,
  recipe: StudioRecipe,
  item: BoardItem
): Promise<Partial<BoardItem>> => {
  const url = await upload(file);
  return {
    config: { ...(item.config ?? {}), studio: recipe },
    imageUrl: url,
    result: null,
    thumbUrl: url,
  };
};

type Live = RefObject<BoardItem[]>;
type Change = (next: BoardItem[]) => void;

const failed = (fallback: string) => (e: unknown) => {
  toast.error(e instanceof Error ? e.message : fallback);
};

/** Places a new Studio picture on the board, with its recipe. */
export const placeStudioPicture = (
  file: File,
  recipe: StudioRecipe,
  at: { x: number; y: number },
  live: Live,
  change: Change
): Promise<void> =>
  studioPictureItem(file, recipe, at, live.current.length + 1)
    .then((made) => {
      const next = [...live.current, made];
      live.current = next;
      change(next);
    })
    .catch(failed("Couldn't place the picture"));

/**
 * What the Studio needs to reopen a board picture it made: its recipe, and
 * how to put the remade picture in its place. Undefined for any other item.
 */
export const studioPictureEditing = (
  item: BoardItem | undefined,
  live: Live,
  change: Change
) => {
  const recipe = item ? recipeOf(item.config) : null;
  if (!(item && recipe)) {
    return;
  }
  return {
    layerId: item.id,
    onReplace: (file: File, next: StudioRecipe) =>
      void updatedStudioPicture(file, next, item)
        .then((patch) => {
          const list = live.current.map((each) =>
            each.id === item.id ? { ...each, ...patch } : each
          );
          live.current = list;
          change(list);
        })
        .catch(failed("Couldn't update the picture")),
    recipe,
  };
};
