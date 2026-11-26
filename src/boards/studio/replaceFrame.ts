import { containedBy } from "../../../config/graph";
import type { BoardItem } from "../../types";
import { compositionOnBoard, type StudioComposition } from "./composition";

/**
 * A frame made from a layout, rebuilt from new settings: everything inside it
 * goes, the new layers go in where it stands, and the frame itself stays the
 * same item (its id, place, name and links: on the brand guide, wired into a
 * node) at the new size, with the new settings kept on it.
 */
export const replaceFrameLayers = (
  items: BoardItem[],
  frameId: string,
  composition: StudioComposition
): BoardItem[] => {
  const frame = items.find((item) => item.id === frameId);
  if (!frame) {
    return items;
  }
  const inside = new Set(containedBy(frame, items).map((item) => item.id));
  inside.delete(frame.id);
  const kept = items.filter((item) => !inside.has(item.id));
  const [fresh, ...layers] = compositionOnBoard(
    composition,
    { x: frame.x, y: frame.y },
    kept
  );
  const rebuilt: BoardItem = {
    ...frame,
    config: { ...frame.config, ...fresh?.config },
    height: composition.height,
    width: composition.width,
  };
  // The layers stack just over the frame, as when it was first made.
  return [
    ...kept.map((item) => (item.id === frame.id ? rebuilt : item)),
    ...layers.map((layer, i) => ({ ...layer, z: frame.z + i + 1 })),
  ];
};
