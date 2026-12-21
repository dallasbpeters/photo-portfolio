import { Square, SquareDashed } from "lucide-react";
import type { BoardItem } from "../../types";
import { ColorWell } from "../ColorWell";
import { Field, num } from "./barFields";
import { type LayerBox, layerBoxOf, withLayerBox } from "./layerBox";

/**
 * A layer's border and padding, in the frame editor's bar: the border's
 * thickness and color, and the room inside it (layerBox.ts). Any layer but
 * a shape, which has a border of its own.
 */
export function LayerBoxControls({
  item,
  onPatch,
}: {
  item: BoardItem;
  onPatch: (patch: Partial<BoardItem>) => void;
}) {
  const box: LayerBox = layerBoxOf(item) ?? {
    color: "#000000",
    padding: 0,
    width: 0,
  };
  const set = (next: Partial<LayerBox>) =>
    onPatch(withLayerBox(item, { ...box, ...next }));
  return (
    <>
      <Field icon={<Square size={14} />} label="Border">
        <input
          aria-label="Border thickness"
          className="creative__input creative__input--num"
          min={0}
          onChange={(e) => set({ width: Math.max(0, num(e.target.value, 0)) })}
          type="number"
          value={box.width}
        />
        <ColorWell
          bindPalette
          label="Border color"
          onChange={(color) => set({ color, width: box.width || 2 })}
          value={box.color}
        />
      </Field>
      <Field icon={<SquareDashed size={14} />} label="Padding">
        <input
          aria-label="Padding"
          className="creative__input creative__input--num"
          min={0}
          onChange={(e) =>
            set({ padding: Math.max(0, num(e.target.value, 0)) })
          }
          type="number"
          value={box.padding}
        />
      </Field>
    </>
  );
}
