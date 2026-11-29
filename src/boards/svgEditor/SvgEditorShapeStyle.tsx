import type { IconSvgElement } from "@hugeicons/react";
import JoinBevelIcon from "@hugeicons-pro/core-stroke-sharp/JoinBevelIcon";
import JoinRoundIcon from "@hugeicons-pro/core-stroke-sharp/JoinRoundIcon";
import JoinStraightIcon from "@hugeicons-pro/core-stroke-sharp/JoinStraightIcon";
import type { SvgEditorEngine } from "./engine";
import { ActionRow, IconAction } from "./SvgEditorKit";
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

const JOINS: { icon: IconSvgElement; label: string; value: StrokeJoin }[] = [
  { icon: JoinStraightIcon, label: "Sharp corners", value: "miter" },
  { icon: JoinRoundIcon, label: "Round corners", value: "round" },
  { icon: JoinBevelIcon, label: "Cut corners", value: "bevel" },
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
      <div className="svg-editor-segment">
        {options.map((option) => (
          <button
            aria-pressed={value === option.value}
            className="svg-editor-segment__option"
            key={option.value}
            onClick={() => onPick(option.value)}
            type="button"
          >
            {option.label}
          </button>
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
      <fieldset className="svg-editor-panel__choice">
        <legend className="svg-editor-panel__choice-label">Line corners</legend>
        <ActionRow>
          {JOINS.map((join) => (
            <IconAction
              icon={join.icon}
              key={join.value}
              label={join.label}
              onClick={() => setShapeStyle(engine, { strokeJoin: join.value })}
              pressed={style.strokeJoin === join.value}
            />
          ))}
        </ActionRow>
      </fieldset>
    </>
  );
}
