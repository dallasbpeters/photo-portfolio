import { BRUSH_MAX, BRUSH_MIN } from "../erase";
import { EditorSlider } from "./EditorSlider";

interface ErasePanelProps {
  brush: number;
  canUndo: boolean;
  hasMarks: boolean;
  isDisabled: boolean;
  isErasing: boolean;
  onBrush: (size: number) => void;
  onClear: () => void;
  onErase: () => void;
  onUndo: () => void;
}

const BUTTON =
  "flex h-8 flex-1 items-center justify-center rounded-control border border-white/15 text-sm text-white/90 uppercase transition-colors hover:border-white/30 hover:text-white disabled:pointer-events-none disabled:opacity-50";

/** The magic eraser: a brush size, and the buttons that act on the marks. */
export function ErasePanel({
  brush,
  canUndo,
  hasMarks,
  isDisabled,
  isErasing,
  onBrush,
  onClear,
  onErase,
  onUndo,
}: ErasePanelProps) {
  return (
    <div className="flex flex-col gap-5">
      <p className="text-sm text-white/80 leading-relaxed">
        Paint over what to take out. The eraser fills in the background behind
        it.
      </p>
      <EditorSlider
        isDisabled={isDisabled || isErasing}
        label="Brush size"
        max={BRUSH_MAX}
        min={BRUSH_MIN}
        onChange={(value) => onBrush(Math.round(value))}
        value={brush}
      />
      <div className="flex items-center gap-2">
        <button
          className={BUTTON}
          disabled={!hasMarks || isErasing}
          onClick={onClear}
          type="button"
        >
          Clear
        </button>
        <button
          className={BUTTON}
          disabled={!canUndo || isErasing}
          onClick={onUndo}
          type="button"
        >
          Undo erase
        </button>
      </div>
      <button
        className={BUTTON}
        disabled={!hasMarks || isErasing || isDisabled}
        onClick={onErase}
        type="button"
      >
        {isErasing ? "Erasing…" : "Erase"}
      </button>
    </div>
  );
}
