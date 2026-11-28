import { ColorWell } from "../../ColorWell";
import { ImagePick } from "../ImagePick";
import { RangeField, SectionFold, SwitchField } from "../StudioFields";
import { ShaderBackdropPick } from "./ShaderBackdrop";
import {
  SVG3D_LOOKS,
  type Svg3dBackground,
  type Svg3dSettings,
  type Svg3dWire,
  type Svg3dWireStyle,
} from "./settings";

const BACKGROUNDS: { id: Svg3dBackground; label: string }[] = [
  { id: "color", label: "Color" },
  { id: "picture", label: "Picture" },
  { id: "shader", label: "Shader" },
  { id: "transparent", label: "Clear" },
];

const WIRES: { id: Svg3dWire; label: string }[] = [
  { id: "off", label: "Solid" },
  { id: "wire", label: "Wireframe" },
  { id: "both", label: "Both" },
];

const WIRE_STYLES: { id: Svg3dWireStyle; label: string }[] = [
  { id: "mesh", label: "Mesh" },
  { id: "edges", label: "Edges" },
];

/**
 * The 3D SVG Studio's settings, in the order they are reached for: the
 * shape, what it is made of, the light, how it is turned, what is behind.
 */

type Numeric = {
  [K in keyof Svg3dSettings]: Svg3dSettings[K] extends number ? K : never;
}[keyof Svg3dSettings];

interface Slider {
  key: Numeric;
  label: string;
  max: number;
  min: number;
  step: number;
}

const SHAPE: Slider[] = [
  { key: "depth", label: "Depth", max: 0.6, min: 0.01, step: 0.01 },
  { key: "bevel", label: "Bevel", max: 0.06, min: 0, step: 0.001 },
];

const MATERIAL: Slider[] = [
  { key: "metalness", label: "Metalness", max: 1, min: 0, step: 0.01 },
  { key: "roughness", label: "Roughness", max: 1, min: 0, step: 0.01 },
  { key: "transmission", label: "Glass", max: 1, min: 0, step: 0.01 },
  { key: "ior", label: "Refraction (IOR)", max: 2.333, min: 1, step: 0.01 },
  { key: "thickness", label: "Thickness", max: 3, min: 0, step: 0.01 },
  { key: "dispersion", label: "Dispersion", max: 10, min: 0, step: 0.1 },
  { key: "iridescence", label: "Iridescence", max: 1, min: 0, step: 0.01 },
  { key: "clearcoat", label: "Clearcoat", max: 1, min: 0, step: 0.01 },
  {
    key: "clearcoatRoughness",
    label: "Clearcoat roughness",
    max: 1,
    min: 0,
    step: 0.01,
  },
];

const LIGHT: Slider[] = [
  { key: "envIntensity", label: "Reflections", max: 3, min: 0, step: 0.05 },
  { key: "ambient", label: "Ambient", max: 4, min: 0, step: 0.05 },
  { key: "directional", label: "Key light", max: 10, min: 0, step: 0.1 },
];

const POSE: Slider[] = [
  { key: "rotX", label: "Tilt", max: 90, min: -90, step: 1 },
  { key: "rotY", label: "Turn", max: 180, min: -180, step: 1 },
  { key: "rotZ", label: "Roll", max: 180, min: -180, step: 1 },
  { key: "zoom", label: "Zoom", max: 2, min: 0.3, step: 0.01 },
];

export function Svg3dControls({
  backdrop,
  onBackdrop,
  onChange,
  selectedImage,
  settings,
}: {
  /** The picture behind, as a local URL, when there is one. */
  backdrop: string | null;
  /** A picture picked: its local URL, and its lasting address if it has one. */
  onBackdrop: (local: string, lasting: string | null) => void;
  onChange: (patch: Partial<Svg3dSettings>) => void;
  selectedImage?: string | null;
  settings: Svg3dSettings;
}) {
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
        section={{ id: "shape", open: true, title: "Shape" }}
      >
        {sliders(SHAPE)}
      </SectionFold>

      <SectionFold
        enabled
        onEnable={always}
        section={{ id: "material", open: true, title: "Material" }}
      >
        <div className="svg3d__looks">
          {SVG3D_LOOKS.map((look) => (
            <button
              className="svg3d__look"
              key={look.name}
              onClick={() => onChange(look.settings)}
              type="button"
            >
              {look.name}
            </button>
          ))}
        </div>
        <div aria-label="Mesh" className="svg3d__sizes" role="radiogroup">
          {WIRES.map((w) => (
            <label className="svg3d__size" key={w.id}>
              <input
                checked={settings.wireframe === w.id}
                className="svg3d__size-input"
                name="svg3d-wireframe"
                onChange={() => onChange({ wireframe: w.id })}
                type="radio"
                value={w.id}
              />
              {w.label}
            </label>
          ))}
        </div>
        {settings.wireframe === "off" ? null : (
          <>
            <div aria-label="Lines" className="svg3d__sizes" role="radiogroup">
              {WIRE_STYLES.map((w) => (
                <label className="svg3d__size" key={w.id}>
                  <input
                    checked={settings.wireStyle === w.id}
                    className="svg3d__size-input"
                    name="svg3d-wire-style"
                    onChange={() => onChange({ wireStyle: w.id })}
                    type="radio"
                    value={w.id}
                  />
                  {w.label}
                </label>
              ))}
            </div>
            <div className="studio__field">
              <span>Line color</span>
              <ColorWell
                alpha={false}
                label="Line color"
                onChange={(wireColor) => onChange({ wireColor })}
                value={settings.wireColor}
              />
            </div>
            <RangeField
              label="Line width"
              max={40}
              min={1}
              onChange={(wireWidth) => onChange({ wireWidth })}
              step={0.5}
              value={settings.wireWidth}
            />
          </>
        )}
        {settings.wireframe === "wire" ? null : (
          <>
            <div className="studio__field">
              <span>Color</span>
              <ColorWell
                alpha={false}
                label="Color"
                onChange={(color) => onChange({ color })}
                value={settings.color}
              />
            </div>
            {sliders(MATERIAL)}
          </>
        )}
      </SectionFold>

      <SectionFold
        enabled
        onEnable={always}
        section={{ id: "light", title: "Light" }}
      >
        {sliders(LIGHT)}
      </SectionFold>

      <SectionFold
        enabled
        onEnable={always}
        section={{
          blurb: "Drag the preview to turn it by hand.",
          id: "pose",
          title: "Turn & spin",
        }}
      >
        {sliders(POSE)}
        <SwitchField
          checked={settings.autoRotate}
          label="Spin in the preview"
          onChange={(autoRotate) => onChange({ autoRotate })}
        />
        {settings.autoRotate ? (
          <RangeField
            label="Spin speed"
            max={4}
            min={0.1}
            onChange={(spin) => onChange({ spin })}
            step={0.1}
            value={settings.spin}
          />
        ) : null}
      </SectionFold>

      <SectionFold
        enabled
        onEnable={always}
        section={{ id: "background", title: "Background" }}
      >
        <div aria-label="Background" className="svg3d__sizes" role="radiogroup">
          {BACKGROUNDS.map((b) => (
            <label className="svg3d__size" key={b.id}>
              <input
                checked={settings.background === b.id}
                className="svg3d__size-input"
                name="svg3d-background"
                onChange={() => onChange({ background: b.id })}
                type="radio"
                value={b.id}
              />
              {b.label}
            </label>
          ))}
        </div>
        {settings.background === "picture" ? (
          <ImagePick
            current={backdrop}
            label="Picture"
            onPick={(url, from) => onBackdrop(url, from ?? null)}
            selectedImage={selectedImage}
          />
        ) : null}
        {settings.background === "shader" ? (
          <ShaderBackdropPick
            onPick={(bgShader) => onChange({ bgShader })}
            picked={settings.bgShader}
          />
        ) : null}
        {settings.background === "transparent" ||
        settings.background === "shader" ? null : (
          <div className="studio__field">
            <span>Color</span>
            <ColorWell
              alpha={false}
              label="Background"
              onChange={(bgColor) => onChange({ bgColor })}
              value={settings.bgColor}
            />
          </div>
        )}
      </SectionFold>
    </div>
  );
}
