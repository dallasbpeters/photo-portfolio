import type { NamedColor } from "../../../config/coverScene";
import { ColorWell } from "../../ColorWell";
import type { StudioValues } from "../types";
import { brandColorsIn, COLOR_PARTS, colorsIn } from "./coverSettings";

const HEX8 = /^(#[0-9a-f]{6})[0-9a-f]{2}$/i;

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
  const changed =
    Boolean(values.flipped) || COLOR_PARTS.some(({ key }) => values[key]);
  return (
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
      {changed ? (
        <button
          className="cover-maker__quiet"
          onClick={() =>
            onValues({
              ...values,
              accent: "",
              flipped: "",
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
  );
}
