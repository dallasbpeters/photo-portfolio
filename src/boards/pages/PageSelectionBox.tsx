import type { PointerEvent } from "react";
import type { PageBox } from "../../../config/pageDesign.js";
import type { ResizeHandle } from "../geometry/alignmentGuides";
import { HANDLES } from "./canvasSnap";
import type { pageGrid } from "./pageGrid";

/**
 * The page builder's box round a multi-selection (PageCanvasStage.tsx), with
 * eight handles: a drag on one sizes every selected layer together, each
 * kept where it was inside the box, as the frame editor sizes a selection.
 */

export const SIDES: Record<ResizeHandle, string> = {
  e: "right",
  n: "top",
  ne: "top right",
  nw: "top left",
  s: "bottom",
  se: "bottom right",
  sw: "bottom left",
  w: "left",
};

/** The box round several boxes. */
export const unionOf = (boxes: PageBox[]): PageBox => {
  const x = Math.min(...boxes.map((b) => b.x));
  const y = Math.min(...boxes.map((b) => b.y));
  return {
    height: Math.max(...boxes.map((b) => b.y + b.height)) - y,
    width: Math.max(...boxes.map((b) => b.x + b.width)) - x,
    x,
    y,
  };
};

/** The box round a multi-selection, with handles that size them all. */
export function SelectionBox({
  box,
  end,
  grid,
  onStart,
  size,
}: {
  box: PageBox;
  end: {
    cancel: () => void;
    finish: () => void;
    move: (e: PointerEvent) => void;
  };
  grid: ReturnType<typeof pageGrid>;
  onStart: (e: PointerEvent<HTMLButtonElement>, handle: ResizeHandle) => void;
  size: PageBox | null;
}) {
  return (
    <div
      className="page-builder__selection"
      data-group=""
      style={grid.style(box)}
    >
      {HANDLES.map((handle) => (
        <button
          aria-label={`Resize the selection from the ${SIDES[handle]}`}
          className="page-builder__resize"
          data-handle={handle}
          key={handle}
          onLostPointerCapture={end.finish}
          onPointerCancel={end.cancel}
          onPointerDown={(e) => onStart(e, handle)}
          onPointerMove={end.move}
          onPointerUp={end.finish}
          tabIndex={-1}
          type="button"
        />
      ))}
      {size ? (
        <span className="page-builder__size">
          {size.width} × {size.height}
        </span>
      ) : null}
    </div>
  );
}
