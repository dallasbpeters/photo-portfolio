import { isCoverColor, type NamedColor } from "../../../config/coverScene";
import { ColorWell } from "../../ColorWell";
import type { StudioValues } from "../types";
import {
  brandColorsIn,
  COLOR_PARTS,
  colorsIn,
  flipColor,
  isColorOn,
} from "./coverSettings";

const HEX8 = /^(#[0-9a-f]{6})[0-9a-f]{2}$/i;

/** Every color of the brand, each on or off for the picture. */
function BrandColors({
  onValues,
  palette,
  values,
}: {
  onValues: (values: StudioValues) => void;
  palette: readonly NamedColor[];
  values: StudioValues;
}) {
  const colors = palette.filter(
    (color, i) =>
      isCoverColor(color.value) &&
      palette.findIndex((other) => other.value === color.value) === i
  );
  if (colors.length === 0) {
    return null;
  }
  return (
    <div className="cover-colors">
      <span className="cover-maker__label">
        The brand's colors the picture may use
      </span>
      <ul className="cover-colors__brand">
        {colors.map((color) => (
          <li key={color.value}>
            <button
              aria-pressed={isColorOn(values, color)}
              className="cover-colors__chip"
              onClick={() => onValues(flipColor(values, color.value))}
              title={color.value}
              type="button"
            >
              <span
                aria-hidden
                className="cover-colors__dot"
                style={{ background: color.value }}
              />
              {color.name || color.value}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The four parts' colors, each the brand's until another is picked. */
export function CoverColorsField({
  onValues,
  palette,
  values,
}: {
  onValues: (values: StudioValues) => void;
  palette: readonly NamedColor[];
  values: StudioValues;
}) {
  const colors = colorsIn(values, brandColorsIn(values, palette));
  const picked = COLOR_PARTS.some(({ key }) => values[key]);
  return (
    <>
      <div className="cover-colors">
        <span className="cover-maker__label">Colors</span>
        <ul className="cover-colors__row">
          {COLOR_PARTS.map(({ key, label }) => (
            <li className="cover-colors__part" key={key}>
              <ColorWell
                alpha={false}
                label={`${label} color`}
                onChange={(next) =>
                  onValues({ ...values, [key]: next.replace(HEX8, "$1") })
                }
                value={colors[key]}
              />
              <span>{label}</span>
            </li>
          ))}
        </ul>
        {picked ? (
          <button
            className="cover-maker__quiet"
            onClick={() =>
              onValues({
                ...values,
                accent: "",
                ground: "",
                main: "",
                second: "",
              })
            }
            type="button"
          >
            Back to the brand's
          </button>
        ) : null}
      </div>
      <BrandColors onValues={onValues} palette={palette} values={values} />
    </>
  );
}
