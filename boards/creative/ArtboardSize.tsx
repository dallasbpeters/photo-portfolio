import type { BoardItem } from "../../types";
import { DocumentSize } from "./DocumentSize";
import { SaveToStudio } from "./SaveToStudio";

/**
 * The size in the editor title. In a component's own screen it is the
 * artboard's editable width and height; on a normal frame it is the
 * document's size, as a menu of sizes to change it to (DocumentSize).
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
    return (
      <>
        <DocumentSize frame={frame} items={items} onChange={onChange} />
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
