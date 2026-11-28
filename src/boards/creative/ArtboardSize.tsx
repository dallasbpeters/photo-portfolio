import { sizeFromTitle } from "../../../config/adLayout";
import type { BoardItem } from "../../types";
import { SaveToStudio } from "./SaveToStudio";

/**
 * The size readout in the editor title. In a component's own screen it is the
 * artboard's editable width and height; on a normal frame it is the frame's
 * fixed size, as before.
 *
 * The artboard is the canvas the component is drawn on. Setting its size
 * makes that canvas the component's own size when it is saved (Done): every
 * copy takes it, and the component opens at it next time. Until a size is
 * set, the component's size follows its layers.
 */
export function ArtboardSize({
  componentScreen,
  frame,
  items,
  onChange,
}: {
  componentScreen: string | undefined;
  frame: BoardItem;
  items: BoardItem[];
  onChange: (next: BoardItem[]) => void;
}) {
  if (!componentScreen) {
    const size = sizeFromTitle(frame.body);
    return (
      <>
        {size ? (
          <span>
            {size.w}×{size.h}px
          </span>
        ) : null}
        <SaveToStudio frame={frame} items={items} onChange={onChange} />
      </>
    );
  }
  // Setting a size makes this canvas the component's own size (saved with
  // it on Done: useComponents.saveOpened).
  const resize = (next: { height?: number; width?: number }) =>
    onChange(
      items.map((item) =>
        item.id === frame.id
          ? {
              ...item,
              ...next,
              config: { ...(item.config ?? {}), canvas: true },
            }
          : item
      )
    );
  const clamp = (value: string) => Math.max(50, Math.round(Number(value) || 0));
  return (
    <span className="creative__artboard-size">
      <label className="creative__artboard-field">
        W
        <input
          aria-label="Artboard width"
          className="creative__artboard-input"
          min={50}
          onChange={(e) => resize({ width: clamp(e.target.value) })}
          type="number"
          value={Math.round(frame.width)}
        />
      </label>
      <label className="creative__artboard-field">
        H
        <input
          aria-label="Artboard height"
          className="creative__artboard-input"
          min={50}
          onChange={(e) => resize({ height: clamp(e.target.value) })}
          type="number"
          value={Math.round(frame.height)}
        />
      </label>
    </span>
  );
}
