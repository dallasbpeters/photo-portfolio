import { Plus, SlidersHorizontal } from "lucide-react";
import {
  paletteToken,
  parsePaletteToken,
} from "../../../config/paletteBinding.js";
import { boardPaintId, normalHex, varFor } from "./colorVars";
import { useColorVars } from "./useColorVars";
import "./ColorVars.css";

/**
 * The board's color variables inside a color picker: click one to use it
 * (keeping the color's own transparency), save the color as a new one, or
 * open the list to change them.
 */
export function ColorVarsRow({
  onChange,
  onManage,
  bindPalette = false,
  value,
}: {
  onChange: (color: string) => void;
  bindPalette?: boolean;
  onManage?: () => void;
  value: string;
}) {
  const ctx = useColorVars();
  if (!ctx) {
    return null;
  }
  const manage = () => {
    onManage?.();
    ctx.open();
  };
  const current = varFor(value, ctx.vars);
  const alpha =
    normalHex(parsePaletteToken(value)?.[2] ?? value)?.slice(7) ?? "";
  return (
    <div className="color-vars-row">
      <span className="color-vars-row__label">
        Variables{current ? ` · ${current.name}` : ""}
      </span>
      <div className="color-vars-row__swatches">
        {ctx.vars.map((v) => (
          <button
            aria-label={v.name}
            aria-pressed={current?.id === v.id}
            className="color-vars-row__swatch"
            key={v.id}
            onClick={() =>
              onChange(
                bindPalette
                  ? paletteToken(boardPaintId(v.id, alpha), v.value + alpha)
                  : v.value + alpha
              )
            }
            style={{ background: v.value }}
            title={v.name}
            type="button"
          />
        ))}
        {current || !normalHex(value) ? null : (
          <button
            aria-label="Save this color as a variable"
            className="color-vars-row__tool"
            onClick={() => {
              if (ctx.add(value)) {
                manage();
              }
            }}
            title="Save this color as a variable"
            type="button"
          >
            <Plus size={12} />
          </button>
        )}
        <button
          aria-label="Edit color variables"
          className="color-vars-row__tool"
          onClick={manage}
          title="Edit color variables"
          type="button"
        >
          <SlidersHorizontal size={12} />
        </button>
      </div>
    </div>
  );
}
