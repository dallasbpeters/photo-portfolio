import { useActiveBrand } from "../../brand/ActiveBrand";
import { ColorWell } from "../../ColorWell";
import { ImagePick } from "../ImagePick";
import { RangeField, SectionFold } from "../StudioFields";
import {
  FINISH_LABELS,
  kindInfo,
  MOCKUP_ANGLES,
  type MockupBackground,
  type MockupReflections,
  type MockupSettings,
  type MockupShadow,
  SURFACES,
  takesColor,
} from "./settings";

/**
 * The Mockup Studio's settings, in the order they are reached for: how the
 * object is finished, how it is turned, the light, the shadow, and what is
 * behind it. The same groups as Mockupreel's editor, as one column.
 */

const BACKGROUNDS: { id: MockupBackground; label: string }[] = [
  { id: "color", label: "Color" },
  { id: "gradient", label: "Gradient" },
  { id: "picture", label: "Picture" },
  { id: "clear", label: "Clear" },
];

const REFLECTIONS: { id: MockupReflections; label: string }[] = [
  { id: "room", label: "Bright room" },
  { id: "studio", label: "Dark studio" },
];

const SHADOWS: { id: MockupShadow; label: string }[] = [
  { id: "none", label: "None" },
  { id: "soft", label: "Soft" },
  { id: "hard", label: "Hard" },
];

type Numeric = {
  [K in keyof MockupSettings]: MockupSettings[K] extends number ? K : never;
}[keyof MockupSettings];

interface Slider {
  key: Numeric;
  label: string;
  max: number;
  min: number;
  step: number;
}

const POSE: Slider[] = [
  { key: "rotX", label: "Tilt", max: 90, min: -90, step: 1 },
  { key: "rotY", label: "Turn", max: 180, min: -180, step: 1 },
  { key: "rotZ", label: "Roll", max: 180, min: -180, step: 1 },
  { key: "zoom", label: "Zoom", max: 2.5, min: 0.3, step: 0.01 },
  { key: "fov", label: "Lens (deg, wide is deep)", max: 70, min: 8, step: 1 },
];

const LIGHT: Slider[] = [
  { key: "lightAngle", label: "Light from (deg)", max: 360, min: 0, step: 1 },
  { key: "key", label: "Key light", max: 6, min: 0, step: 0.05 },
  { key: "ambient", label: "Fill", max: 2, min: 0, step: 0.05 },
];

/** One choice of several, as labelled buttons (hidden radios, see Svg3dTool.css). */
function Choice<T extends string>({
  label,
  name,
  onPick,
  options,
  value,
}: {
  label: string;
  name: string;
  onPick: (id: T) => void;
  options: { id: T; label: string }[];
  value: T;
}) {
  return (
    <div aria-label={label} className="svg3d__sizes" role="radiogroup">
      {options.map((o) => (
        <label className="svg3d__size" key={o.id}>
          <input
            checked={value === o.id}
            className="svg3d__size-input"
            name={name}
            onChange={() => onPick(o.id)}
            type="radio"
            value={o.id}
          />
          {o.label}
        </label>
      ))}
    </div>
  );
}

export function MockupControls({
  backdrop,
  onBackdrop,
  onChange,
  selectedImage,
  settings,
}: {
  /** The picture behind, as a local URL, when there is one. */
  backdrop: string | null;
  onBackdrop: (local: string, lasting: string | null) => void;
  onChange: (patch: Partial<MockupSettings>) => void;
  selectedImage?: string | null;
  settings: MockupSettings;
}) {
  const info = kindInfo(settings.kind);
  const paper = info.group !== "Devices";
  const colored = takesColor(settings.kind);
  const brand = (useActiveBrand()?.kit?.resolvedDoc.palette ?? []).filter(
    (p, i, all) => all.findIndex((q) => q.value === p.value) === i
  );
  const sliders = (list: Slider[]) =>
    list.map((s) => (
      <RangeField
        key={s.key}
        label={s.label}
        max={s.max}
        min={s.min}
        onChange={(next) => onChange({ [s.key]: next })}
        step={s.step}
        value={settings[s.key]}
      />
    ));
  const always = () => undefined;

  return (
    <div className="studio__controls">
      <SectionFold
        enabled
        onEnable={always}
        section={{ id: "finish", open: true, title: "Finish" }}
      >
        {info.finishes.length > 1 ? (
          <Choice
            label="Finish"
            name="mockup-finish"
            onPick={(finish) => onChange({ finish })}
            options={info.finishes.map((id) => ({
              id,
              label: FINISH_LABELS[id],
            }))}
            value={settings.finish}
          />
        ) : null}
        {settings.kind === "laptop" ? (
          <RangeField
            label="Lid open (deg)"
            max={180}
            min={60}
            onChange={(lid) => onChange({ lid })}
            step={1}
            value={settings.lid}
          />
        ) : null}
        {colored ? (
          <div className="studio__field">
            <span>Color</span>
            <ColorWell
              alpha={false}
              label="Object color"
              onChange={(color) => onChange({ color })}
              value={settings.color}
            />
          </div>
        ) : null}
        {colored && brand.length > 0 ? (
          <div className="mockup__chips">
            {brand.map((p) => (
              <button
                aria-label={p.name}
                aria-pressed={settings.color === p.value}
                className="mockup__chip"
                key={p.value}
                onClick={() => onChange({ color: p.value })}
                style={{ background: p.value }}
                title={p.name}
                type="button"
              />
            ))}
          </div>
        ) : null}
        {paper ? (
          <RangeField
            label="Gloss"
            max={1}
            min={0}
            onChange={(gloss) => onChange({ gloss })}
            step={0.01}
            value={settings.gloss}
          />
        ) : null}
      </SectionFold>

      <SectionFold
        enabled
        onEnable={always}
        section={{
          blurb: "Drag the preview to turn it by hand.",
          id: "angle",
          open: true,
          title: "Angle",
        }}
      >
        <div className="svg3d__looks">
          {MOCKUP_ANGLES.map((angle) => (
            <button
              className="svg3d__look"
              key={angle.label}
              onClick={() => onChange(angle.pose)}
              type="button"
            >
              {angle.label}
            </button>
          ))}
        </div>
        {sliders(POSE)}
      </SectionFold>

      <SectionFold
        enabled
        onEnable={always}
        section={{ id: "light", title: "Light" }}
      >
        {sliders(LIGHT)}
        <Choice
          label="Reflections"
          name="mockup-reflections"
          onPick={(reflections) => onChange({ reflections })}
          options={REFLECTIONS}
          value={settings.reflections}
        />
      </SectionFold>

      <SectionFold
        enabled
        onEnable={always}
        section={{ id: "shadow", title: "Shadow" }}
      >
        <Choice
          label="Shadow"
          name="mockup-shadow"
          onPick={(shadow) => onChange({ shadow })}
          options={SHADOWS}
          value={settings.shadow}
        />
        {settings.shadow === "none" ? null : (
          <>
            <RangeField
              label="Strength"
              max={1}
              min={0}
              onChange={(shadowStrength) => onChange({ shadowStrength })}
              step={0.01}
              value={settings.shadowStrength}
            />
            <RangeField
              label="Lift off the surface"
              max={2}
              min={0}
              onChange={(lift) => onChange({ lift })}
              step={0.01}
              value={settings.lift}
            />
          </>
        )}
      </SectionFold>

      <SectionFold
        enabled
        onEnable={always}
        section={{ id: "background", open: true, title: "Background" }}
      >
        <Choice
          label="Surface"
          name="mockup-surface"
          onPick={(surface) => onChange({ surface })}
          options={SURFACES}
          value={settings.surface}
        />
        <Choice
          label="Background"
          name="mockup-background"
          onPick={(background) => onChange({ background })}
          options={BACKGROUNDS}
          value={settings.background}
        />
        {settings.background === "picture" ? (
          <ImagePick
            current={backdrop}
            label="Picture behind"
            onPick={(url, from) => onBackdrop(url, from ?? null)}
            selectedImage={selectedImage}
          />
        ) : null}
        {settings.background === "clear" ? null : (
          <div className="studio__field">
            <span>{settings.background === "gradient" ? "Top" : "Color"}</span>
            <ColorWell
              alpha={false}
              label="Background"
              onChange={(bgColor) => onChange({ bgColor })}
              value={settings.bgColor}
            />
          </div>
        )}
        {settings.background === "gradient" ? (
          <div className="studio__field">
            <span>Foot</span>
            <ColorWell
              alpha={false}
              label="Gradient foot"
              onChange={(bgColor2) => onChange({ bgColor2 })}
              value={settings.bgColor2}
            />
          </div>
        ) : null}
      </SectionFold>
    </div>
  );
}
