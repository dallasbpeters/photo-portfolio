import type paper from "paper";
import { useEffect, useRef, useState } from "react";
import type { SvgEditorEngine } from "./engine";
import { RotateHandle } from "./RotateHandle";
import {
  type BoxHandle,
  CORNER_HANDLES,
  handleAnchor,
  SIDES,
  type Side,
  scaleSelectionTo,
  selectionBox,
} from "./scale";
import { onSelectionMoved } from "./selectionMoved";

/** What the Select tool draws over the canvas: the box and the turn handle. */
export function SelectBox({ engine }: { engine: SvgEditorEngine }) {
  return (
    <>
      <SelectionFrame engine={engine} />
      <RotateHandle engine={engine} />
    </>
  );
}

/**
 * The box round everything selected, a group included, with a handle at
 * each corner and each side: a corner scales it all (in proportion unless
 * that's off; Shift flips it), a side stretches it one way. Drawn over the
 * canvas, never into the drawing, so it can't end up in the saved file.
 * Shown with the Select tool whenever anything is selected.
 */

interface ViewBox {
  height: number;
  left: number;
  top: number;
  width: number;
}

const HANDLES: BoxHandle[] = [
  ...CORNER_HANDLES,
  ...(Object.keys(SIDES) as Side[]),
];

const LABELS: Record<BoxHandle, string> = {
  bottomCenter: "Stretch from the bottom",
  bottomLeft: "Scale from the bottom left",
  bottomRight: "Scale from the bottom right",
  leftCenter: "Stretch from the left",
  rightCenter: "Stretch from the right",
  topCenter: "Stretch from the top",
  topLeft: "Scale from the top left",
  topRight: "Scale from the top right",
};

/** Where a handle sits on the box, as fractions across and down. */
const AT: Record<BoxHandle, [number, number]> = {
  bottomCenter: [0.5, 1],
  bottomLeft: [0, 1],
  bottomRight: [1, 1],
  leftCenter: [0, 0.5],
  rightCenter: [1, 0.5],
  topCenter: [0.5, 0],
  topLeft: [0, 0],
  topRight: [1, 0],
};

const viewBoxOf = (engine: SvgEditorEngine): ViewBox | null => {
  const box = selectionBox(engine);
  if (!box) {
    return null;
  }
  const { view } = engine.scope;
  const a = view.projectToView(box.topLeft);
  const b = view.projectToView(box.bottomRight);
  return { height: b.y - a.y, left: a.x, top: a.y, width: b.x - a.x };
};

export function SelectionFrame({ engine }: { engine: SvgEditorEngine }) {
  const [box, setBox] = useState<ViewBox | null>(null);
  const drag = useRef<{
    axis: "x" | "y" | null;
    from: paper.Point;
    start: paper.Rectangle;
  } | null>(null);

  useEffect(() => {
    const place = () => setBox(viewBoxOf(engine));
    place();
    const off = [
      engine.subscribe(place),
      engine.onView(place),
      onSelectionMoved(engine, place),
    ];
    return () => {
      for (const unsubscribe of off) {
        unsubscribe();
      }
    };
  }, [engine]);

  if (!box) {
    return null;
  }

  /** The pointer in the drawing's own units. */
  const pointOf = (e: React.PointerEvent<HTMLElement>) => {
    const stage = e.currentTarget
      .closest(".svg-editor__stage")
      ?.getBoundingClientRect();
    return engine.scope.view.viewToProject(
      new engine.scope.Point(
        e.clientX - (stage?.left ?? 0),
        e.clientY - (stage?.top ?? 0)
      )
    );
  };

  return (
    <div
      className="svg-editor__selection"
      style={{
        height: box.height,
        left: box.left,
        top: box.top,
        width: box.width,
      }}
    >
      {HANDLES.map((handle) => (
        <button
          aria-label={LABELS[handle]}
          className={`svg-editor__selection-handle svg-editor__selection-handle--${handle}`}
          key={handle}
          onPointerDown={(e) => {
            const start = selectionBox(engine);
            if (!start || e.button !== 0) {
              return;
            }
            e.preventDefault();
            e.stopPropagation();
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // No live pointer to capture (a synthetic one): drag without it.
            }
            engine.checkpoint();
            drag.current = { ...handleAnchor(start, handle), start };
          }}
          onPointerMove={(e) => {
            const held = drag.current;
            if (!held) {
              return;
            }
            scaleSelectionTo(engine, {
              ...held,
              point: pointOf(e),
              shift: e.shiftKey,
            });
            setBox(viewBoxOf(engine));
          }}
          onPointerUp={() => {
            if (drag.current) {
              drag.current = null;
              engine.notify();
            }
          }}
          style={{
            left: `${AT[handle][0] * 100}%`,
            top: `${AT[handle][1] * 100}%`,
          }}
          title={LABELS[handle]}
          type="button"
        />
      ))}
    </div>
  );
}
