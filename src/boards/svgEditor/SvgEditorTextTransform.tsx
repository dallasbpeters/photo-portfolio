import type { SvgEditorEngine } from "./engine";
import {
  MAX_SKEW,
  selectedTexts,
  type TextTransform,
  transformOf,
  transformSelectedText,
} from "./textTransform";

/**
 * Rotate and Skew for the selected text, as exact angles: a number to type
 * and a slider to drag. Every selected text takes the same angle, so a row
 * of labels can be set to one tilt at once. A drag is one undo step.
 */

function AngleField({
  engine,
  label,
  max,
  name,
  value,
}: {
  engine: SvgEditorEngine;
  label: string;
  max: number;
  name: keyof TextTransform;
  value: number;
}) {
  const set = (next: number, step: boolean) => {
    if (Number.isFinite(next)) {
      transformSelectedText(engine, { [name]: next }, step);
    }
  };
  return (
    <div className="svg-editor-panel__angle">
      <label className="svg-editor-panel__field">
        <span>{label}</span>
        <input
          className="svg-editor-panel__number"
          max={max}
          min={-max}
          onChange={(e) => set(Number(e.target.value), true)}
          step={0.5}
          type="number"
          value={value}
        />
      </label>
      <input
        aria-label={`${label}, slider`}
        className="svg-editor-panel__slider"
        max={max}
        min={-max}
        onChange={(e) => set(Number(e.target.value), false)}
        // The drag's undo step, recorded once as it starts.
        onPointerDown={() => engine.checkpoint()}
        step={0.5}
        type="range"
        value={value}
      />
    </div>
  );
}

export function SvgEditorTextTransform({
  engine,
}: {
  engine: SvgEditorEngine;
}) {
  const [first] = selectedTexts(engine);
  if (!first) {
    return null;
  }
  const now = transformOf(first);
  return (
    <section className="svg-editor-panel__section">
      <p className="svg-editor-panel__heading">Text angle</p>
      <AngleField
        engine={engine}
        label="Rotate (°)"
        max={180}
        name="rotation"
        value={now.rotation}
      />
      <AngleField
        engine={engine}
        label="Skew (°)"
        max={MAX_SKEW}
        name="skew"
        value={now.skew}
      />
    </section>
  );
}
