import { Button } from "../../components/ui/button";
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
        <Button
          disabled={!hasMarks || isErasing}
          onClick={onClear}
          type="button"
          variant="outline"
        >
          Clear
        </Button>
        <Button
          disabled={!canUndo || isErasing}
          onClick={onUndo}
          type="button"
          variant="outline"
        >
          Undo erase
        </Button>
      </div>
      <Button
        disabled={!hasMarks || isErasing || isDisabled}
        onClick={onErase}
        type="button"
        variant="outline"
      >
        {isErasing ? "Erasing…" : "Erase"}
      </Button>
    </div>
  );
}
