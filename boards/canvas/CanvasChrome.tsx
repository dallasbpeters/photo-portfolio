import { HugeiconsIcon } from "@hugeicons/react";
import Layers01Icon from "@hugeicons-pro/core-stroke-standard/Layers01Icon";
import MagicWand01Icon from "@hugeicons-pro/core-stroke-standard/MagicWand01Icon";
import MapsIcon from "@hugeicons-pro/core-stroke-standard/MapsIcon";
import { useState } from "react";
import { toast } from "sonner";
import type { BoardItem } from "../../types";
import { organizeBoard } from "../geometry/organizeBoard";
import type { CanvasViewport } from "../hooks/useCanvasViewport";
import { LayersPanel } from "../panels/LayersPanel";
import { BoardMap } from "./BoardMap";
import "./CanvasChrome.css";

/**
 * The bottom-right chrome: zoom controls, and the layers panel's toggle.
 *
 * Kept out of BoardCanvas because the canvas's own function was already at the
 * complexity ceiling, and this is self-contained chrome — the panel's open
 * state, the button that toggles it, and the zoom box that hosts the button.
 */
export function CanvasChrome({
  items,
  onChange,
  onSelect,
  readOnly,
  selectedId,
  view,
}: {
  items: BoardItem[];
  onChange: (items: BoardItem[]) => void;
  onSelect: (item: BoardItem) => void;
  readOnly?: boolean;
  selectedId: string | null;
  view: CanvasViewport;
}) {
  const [showLayers, setShowLayers] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const organize = () => {
    const next = organizeBoard(items);
    if (next === items) {
      toast("The board is already tidy.");
      return;
    }
    onChange(next);
    toast.success(
      "Organized: each kind of frame in its own row. Undo puts it back."
    );
  };
  return (
    <>
      {!readOnly && showLayers ? (
        <LayersPanel
          items={items}
          onChange={onChange}
          onClose={() => setShowLayers(false)}
          onSelect={onSelect}
          selectedId={selectedId}
        />
      ) : null}
      <div className="canvas-chrome">
        {showMap ? (
          <BoardMap items={items} selectedId={selectedId} view={view} />
        ) : null}
        <div className="canvas-chrome__bar">
          <button
            aria-label="Map of the board"
            aria-pressed={showMap}
            className={`canvas-chrome__button canvas-chrome__button--layers ${
              showMap ? "canvas-chrome__button--on" : ""
            }`}
            onClick={() => setShowMap((open) => !open)}
            title="Show where everything is on the board"
            type="button"
          >
            <HugeiconsIcon aria-hidden icon={MapsIcon} size={16} />
          </button>
          {readOnly ? null : (
            <button
              aria-label="Organize the board"
              className="canvas-chrome__button canvas-chrome__button--layers"
              onClick={organize}
              title="Put each kind of frame in its own row, with what is on it"
              type="button"
            >
              <HugeiconsIcon aria-hidden icon={MagicWand01Icon} size={16} />
            </button>
          )}
          {readOnly ? null : (
            <button
              aria-label="Layers"
              aria-pressed={showLayers}
              className={`canvas-chrome__button canvas-chrome__button--layers ${
                showLayers ? "canvas-chrome__button--on" : ""
              }`}
              onClick={() => setShowLayers((open) => !open)}
              type="button"
            >
              <HugeiconsIcon aria-hidden icon={Layers01Icon} size={16} />
            </button>
          )}
          <button
            aria-label="Zoom out"
            className="canvas-chrome__button"
            onClick={() => view.zoomBy(1 / 1.25)}
            type="button"
          >
            −
          </button>
          <span className="canvas-chrome__scale">
            {Math.round(view.viewport.scale * 100)}%
          </span>
          <button
            aria-label="Zoom in"
            className="canvas-chrome__button"
            onClick={() => view.zoomBy(1.25)}
            type="button"
          >
            +
          </button>
          <button
            className="canvas-chrome__button canvas-chrome__button--fit"
            onClick={view.fit}
            type="button"
          >
            Fit
          </button>
        </div>
      </div>
    </>
  );
}
