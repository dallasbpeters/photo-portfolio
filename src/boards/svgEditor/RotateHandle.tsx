import { RotateCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { SvgEditorEngine } from "./engine";
import { selectionBounds, startHandleTurn } from "./rotate";

/**
 * A handle above the selection that turns it: press and drag round. Shift
 * turns in 15° steps. Shown with the Select tool whenever anything is
 * selected, so turning never depends on finding an invisible ring by a
 * corner (the ring still works too).
 */

/** How far above the selection's top edge the handle sits, in screen px. */
const LIFT = 28;

export function RotateHandle({ engine }: { engine: SvgEditorEngine }) {
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  const turning = useRef<ReturnType<typeof startHandleTurn>>(null);

  useEffect(() => {
    const place = () => {
      const box = selectionBounds(engine);
      if (!box) {
        setAt(null);
        return;
      }
      const top = engine.scope.view.projectToView(box.topCenter);
      setAt({ x: top.x, y: top.y - LIFT });
    };
    place();
    const off = [engine.subscribe(place), engine.onView(place)];
    return () => {
      for (const unsubscribe of off) {
        unsubscribe();
      }
    };
  }, [engine]);

  if (!at) {
    return null;
  }
  /** The pointer in the stage's own pixels, as the view measures them. */
  const local = (e: React.PointerEvent<HTMLElement>) => {
    const stage = e.currentTarget.parentElement?.getBoundingClientRect();
    return {
      x: e.clientX - (stage?.left ?? 0),
      y: e.clientY - (stage?.top ?? 0),
    };
  };
  return (
    <button
      aria-label="Rotate: drag round (Shift for 15° steps)"
      className="svg-editor__rotate-handle"
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        try {
          // Keeps the turn going when the pointer leaves the small handle.
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // No live pointer to capture (a synthetic one): turn without it.
        }
        turning.current = startHandleTurn(engine, local(e));
      }}
      onPointerMove={(e) => turning.current?.(local(e), e.shiftKey)}
      onPointerUp={() => {
        turning.current = null;
      }}
      style={{ left: at.x, top: at.y }}
      title="Drag round to rotate. Shift: 15° steps"
      type="button"
    >
      <RotateCw aria-hidden size={12} />
    </button>
  );
}
