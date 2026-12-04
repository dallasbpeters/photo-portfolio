import { useId } from "react";
import { useActiveBrand } from "../brand/ActiveBrand";
import type { ShaderProp } from "./shaderConfig";

/**
 * The words a shader draws (Text's `text`, Ascii's `characters`), its font
 * and its weight. The library loads any Google Fonts family by its name, so
 * the font is a name: the brand's typefaces and common families are offered,
 * and any other can be typed.
 */

interface Props {
  current: unknown;
  onChange: (value: unknown) => void;
  prop: ShaderProp;
}

const COMMON_FONTS = [
  "Inter",
  "Archivo",
  "Public Sans",
  "DM Sans",
  "Geist",
  "Manrope",
  "Space Grotesk",
  "Playfair Display",
  "Fraunces",
  "Instrument Serif",
  "Bebas Neue",
  "Anton",
  "JetBrains Mono",
];

const WEIGHTS = [100, 200, 300, 400, 500, 600, 700, 800, 900];

export function TextControl({ current, onChange, prop }: Props) {
  return (
    <label className="control--stacked">
      <span className="control__label-row">{prop.label}</span>
      <textarea
        aria-label={prop.label}
        className="control__field"
        onChange={(e) => onChange(e.target.value)}
        onPointerDown={(e) => e.stopPropagation()}
        rows={3}
        value={typeof current === "string" ? current : ""}
      />
    </label>
  );
}

export function FontFamilyControl({ current, onChange, prop }: Props) {
  const list = useId();
  const brand = useActiveBrand()?.kit?.resolvedDoc.typefaces ?? [];
  const names = [
    ...new Set([...brand.map((face) => face.name), ...COMMON_FONTS]),
  ];
  return (
    <label className="control--stacked">
      <span className="control__label-row">{prop.label}</span>
      <input
        aria-label={prop.label}
        className="control__field"
        list={list}
        onChange={(e) => onChange(e.target.value)}
        onPointerDown={(e) => e.stopPropagation()}
        placeholder="A Google Fonts family"
        type="text"
        value={typeof current === "string" ? current : ""}
      />
      <datalist id={list}>
        {names.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
    </label>
  );
}

export function FontWeightControl({ current, onChange, prop }: Props) {
  return (
    <label className="control--stacked">
      <span className="control__label-row">{prop.label}</span>
      <select
        aria-label={prop.label}
        className="control__field"
        onChange={(e) => onChange(Number(e.target.value))}
        onPointerDown={(e) => e.stopPropagation()}
        value={String(typeof current === "number" ? current : 400)}
      >
        {WEIGHTS.map((weight) => (
          <option key={weight} value={weight}>
            {weight}
          </option>
        ))}
      </select>
    </label>
  );
}
