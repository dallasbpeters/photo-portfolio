import { Group, Maximize2, Minus, MousePointer2, Plus } from "lucide-react";
import type { PickLevel } from "./pickLevel";
import type { useArtboardZoom } from "./useArtboardZoom";

/**
 * The artboard's zoom, in the stage's corner: out, how big it's shown
 * (against the frame's real size), in, and back to fit. Pinch, ⌘/Ctrl +
 * wheel and ⌘+ / ⌘− / ⌘0 do the same. Beside it, what a click in an auto
 * layout picks: the auto layout, or the layer under the pointer.
 */
export function ZoomBar({
  onPick,
  pick,
  view,
}: {
  onPick: (level: PickLevel) => void;
  pick: PickLevel;
  view: ReturnType<typeof useArtboardZoom>;
}) {
  return (
    <div className="creative-zoom">
      <button
        aria-label="Click picks the auto layout"
        aria-pressed={pick === "group"}
        className="creative__icon"
        onClick={() => onPick("group")}
        title="Pick auto layouts: a click picks the whole auto layout, a click inside it goes one level in"
        type="button"
      >
        <Group size={14} />
      </button>
      <button
        aria-label="Click picks the layer"
        aria-pressed={pick === "layer"}
        className="creative__icon"
        onClick={() => onPick("layer")}
        title="Pick layers: a click picks the layer under the pointer, however deep"
        type="button"
      >
        <MousePointer2 size={14} />
      </button>
      <span aria-hidden className="creative__divider" />
      <button
        aria-label="Zoom out (⌘−)"
        className="creative__icon"
        onClick={view.zoomOut}
        title="Zoom out (⌘−)"
        type="button"
      >
        <Minus size={14} />
      </button>
      <span className="creative-zoom__level">
        {Math.round(view.scale * 100)}%
      </span>
      <button
        aria-label="Zoom in (⌘+)"
        className="creative__icon"
        onClick={view.zoomIn}
        title="Zoom in (⌘+)"
        type="button"
      >
        <Plus size={14} />
      </button>
      <button
        aria-label="Fit to screen (⌘0)"
        aria-pressed={!view.zoomed}
        className="creative__icon"
        onClick={view.fit}
        title="Fit to screen (⌘0)"
        type="button"
      >
        <Maximize2 size={14} />
      </button>
    </div>
  );
}
