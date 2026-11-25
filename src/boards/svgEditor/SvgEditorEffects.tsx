import { type Effects, selectionEffects, setEffects } from "./effects";
import type { SvgEditorEngine } from "./engine";

/**
 * Effects on the selected shapes: blur, grain, dither and posterize. Each
 * saves into the SVG as a real filter. To clip a blurred shape, put the
 * clipping shape on top, select both and press Clip.
 */

const FIELDS: {
  hint: string;
  key: keyof Effects;
  label: string;
  max: number;
  /** Shown value from the stored one, and back. */
  scale: number;
  step: number;
}[] = [
  {
    hint: "Blur radius",
    key: "blur",
    label: "Blur",
    max: 200,
    scale: 1,
    step: 1,
  },
  {
    hint: "Film grain, 0–100",
    key: "grain",
    label: "Grain",
    max: 100,
    scale: 100,
    step: 5,
  },
  {
    hint: "Tones per colour, scattered: 2 is two-tone. 0 is off",
    key: "dither",
    label: "Dither",
    max: 16,
    scale: 1,
    step: 1,
  },
  {
    hint: "Tones per colour, in flat bands. 0 is off",
    key: "posterize",
    label: "Posterize",
    max: 16,
    scale: 1,
    step: 1,
  },
];

export function SvgEditorEffects({ engine }: { engine: SvgEditorEngine }) {
  if (engine.selectedTop.length === 0) {
    return null;
  }
  const fx = selectionEffects(engine);
  return (
    <section className="svg-editor-panel__section">
      <p className="svg-editor-panel__heading">Effects</p>
      {FIELDS.map((field) => (
        <label
          className="svg-editor-panel__field"
          key={field.key}
          title={field.hint}
        >
          <span>{field.label}</span>
          <input
            className="svg-editor-panel__number"
            max={field.max}
            min={0}
            onChange={(e) => {
              const shown = Number(e.target.value) || 0;
              setEffects(engine, { [field.key]: shown / field.scale });
            }}
            step={field.step}
            type="number"
            value={Math.round((fx[field.key] ?? 0) * field.scale * 100) / 100}
          />
        </label>
      ))}
      <p className="svg-editor-panel__hint">
        To clip a blurred shape: put the clipping shape on top, select both and
        press Clip.
      </p>
    </section>
  );
}
