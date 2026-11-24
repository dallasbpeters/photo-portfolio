import { Button } from "@/components/ui/button";
import type { SvgEditorEngine } from "./engine";
import {
  type ShapeStyle,
  type StrokeCap,
  type StrokeJoin,
  setShapeStyle,
  shapeStyleOf,
} from "./strokeShape";

/**
 * Corner radius, line ends and line joins, under the paint in the side panel
 * (strokeShape.ts does the work). The radius only shows when a selected shape
 * has corners to round.
 */

const CAPS: { label: string; value: StrokeCap }[] = [
  { label: "Butt", value: "butt" },
  { label: "Round", value: "round" },
  { label: "Square", value: "square" },
];

const JOINS: { label: string; value: StrokeJoin }[] = [
  { label: "Miter", value: "miter" },
  { label: "Round", value: "round" },
  { label: "Bevel", value: "bevel" },
];

function Choice<T extends string>({
  label,
  onPick,
  options,
  value,
}: {
  label: string;
  onPick: (value: T) => void;
  options: { label: string; value: T }[];
  value: T;
}) {
  return (
    <fieldset className="svg-editor-panel__choice">
      <legend className="svg-editor-panel__choice-label">{label}</legend>
      <div className="svg-editor-panel__grid svg-editor-panel__grid--three">
        {options.map((option) => (
          <Button
            aria-pressed={value === option.value}
            key={option.value}
            onClick={() => onPick(option.value)}
            size="xs"
            variant={value === option.value ? "selected" : "ghost"}
          >
            {option.label}
          </Button>
        ))}
      </div>
    </fieldset>
  );
}

export function SvgEditorShapeStyle({ engine }: { engine: SvgEditorEngine }) {
  const style: ShapeStyle | null = shapeStyleOf(engine);
  if (!style) {
    return null;
  }
  return (
    <>
      {style.cornerRadius === null ? null : (
        <label className="svg-editor-panel__field">
          <span>Corner radius</span>
          <input
            className="svg-editor-panel__number"
            min={0}
            onChange={(e) =>
              setShapeStyle(engine, {
                cornerRadius: Number(e.target.value) || 0,
              })
            }
            step={1}
            type="number"
            value={Number(style.cornerRadius.toFixed(2))}
          />
        </label>
      )}
      <Choice
        label="Line ends"
        onPick={(strokeCap) => setShapeStyle(engine, { strokeCap })}
        options={CAPS}
        value={style.strokeCap}
      />
      <Choice
        label="Line corners"
        onPick={(strokeJoin) => setShapeStyle(engine, { strokeJoin })}
        options={JOINS}
        value={style.strokeJoin}
      />
    </>
  );
}
