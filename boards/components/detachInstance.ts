import type { BoardItem } from "../../types.ts";
import { newItemId } from "../io/newItemId.ts";
import { type BrandComponent, expandInstance } from "./model.ts";
import { stackChildrenAs } from "./stackChildren.ts";

/**
 * The board with one instance made into ordinary layers, no longer linked:
 * where it was, in its frame, stacked where it stood. Null with nothing to
 * put down.
 *
 * Each layer takes the instance's frame. The component's layers still
 * named the frame the component was made in, so detached layers left the
 * frame they were dropped in for that one, and vanished from it. Their
 * order is whole numbers, as the board stores it: everything above the
 * instance moves up to make room.
 */
export const detachInstance = (
  items: BoardItem[],
  item: BoardItem,
  component: BrandComponent,
  newId: () => string = newItemId
): { items: BoardItem[]; layers: BoardItem[] } | null => {
  const expanded = expandInstance(item, component);
  if (expanded.length === 0) {
    return null;
  }
  const ids = new Map(expanded.map((layer) => [layer.id, newId()]));
  const frame = (item.config as { frame?: unknown } | null)?.frame;
  const layers = expanded.map((layer, k) => {
    const { frame: _made, ...rest } = layer.config
      ? stackChildrenAs(layer.config, (id) => ids.get(id))
      : {};
    const config: Record<string, unknown> =
      typeof frame === "string" ? { ...rest, frame } : rest;
    return {
      ...layer,
      config: Object.keys(config).length > 0 ? config : null,
      id: ids.get(layer.id) ?? newId(),
      z: item.z + k,
    };
  });
  const room = layers.length - 1;
  return {
    items: [
      ...items
        .filter((i) => i.id !== item.id)
        .map((i) => (i.z > item.z ? { ...i, z: i.z + room } : i)),
      ...layers,
    ],
    layers,
  };
};
