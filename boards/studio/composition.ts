import { BLANK_ITEM } from "../../components/admin/boardEditor/placement";
import type { BoardItem } from "../../types";
import { newItemId } from "../io/newItemId";
import type { StudioRecipe } from "./types";

/** Editable layers made in Studio, positioned relative to their own origin. */
export interface StudioComposition {
  height: number;
  items: BoardItem[];
  /** Told the frame's id once it is on the board (Add to brand guide). */
  onPlaced?: (frameId: string) => void;
  /** How a layout made it, kept on the frame so the Studio can reopen it. */
  recipe?: StudioRecipe;
  title: string;
  width: number;
}

const topZ = (items: BoardItem[]): number =>
  Math.max(0, ...items.map((item) => item.z)) + 1;

/** A stack's children, renamed to the ids their layers now have. */
const withChildIds = (
  config: BoardItem["config"],
  ids: Map<string, string>
): BoardItem["config"] => {
  const stack = config?.stack as { children?: unknown } | undefined;
  if (!(stack && Array.isArray(stack.children))) {
    return config;
  }
  const children = stack.children.map((id) =>
    typeof id === "string" ? (ids.get(id) ?? id) : id
  );
  return { ...config, stack: { ...stack, children } };
};

/** One designed frame on the board, with the generated layers inside it. */
export const compositionOnBoard = (
  composition: StudioComposition,
  point: { x: number; y: number },
  existing: BoardItem[]
): BoardItem[] => {
  const z = topZ(existing);
  const frame: BoardItem = {
    ...BLANK_ITEM,
    ...point,
    body: composition.title,
    config: {
      designed: true,
      ...(composition.recipe ? { studio: composition.recipe } : {}),
    },
    height: composition.height,
    id: newItemId(),
    kind: "frame",
    width: composition.width,
    z,
  };
  // New ids for the layers, and any auto-layout stack among them pointed at
  // its children's new ids.
  const ids = new Map(composition.items.map((item) => [item.id, newItemId()]));
  return [
    frame,
    ...composition.items.map((item, index) => ({
      ...item,
      config: withChildIds(item.config, ids),
      id: ids.get(item.id) ?? newItemId(),
      x: point.x + item.x,
      y: point.y + item.y,
      z: z + index + 1,
    })),
  ];
};
