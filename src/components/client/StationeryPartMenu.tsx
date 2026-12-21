import { ContextMenu } from "@base-ui/react/context-menu";
import { Check } from "lucide-react";
import type { SideValues } from "../../../config/clientBrand";
import { colorKeyOf, PAGE, PART_LABELS } from "./stationeryParts";

/**
 * What a right-click on a part of a card or letterhead offers: its color,
 * from the brand's palette or the layout's own, its settings, and putting it
 * back where the layout puts it.
 */
export function StationeryPartMenu({
  onChange,
  onReset,
  onShow,
  palette,
  part,
  side,
  values,
}: {
  onChange: (key: string, value: string) => void;
  onReset: (part: string) => void;
  onShow: (part: string) => void;
  palette: string[];
  part: string;
  side: string;
  values: SideValues;
}) {
  const key = colorKeyOf(side, part);
  const current = key ? String(values[key] ?? "").toLowerCase() : "";
  return (
    <ContextMenu.Group className="stationery-menu__part">
      {/* A label must sit in a group (Base UI error 31 without one). */}
      <ContextMenu.GroupLabel className="stationery-menu__label">
        {PART_LABELS[part] ?? part}
      </ContextMenu.GroupLabel>
      {key ? (
        <ContextMenu.Group
          aria-label="Color"
          className="stationery-menu__swatches"
        >
          <ContextMenu.Item
            aria-label="The layout's own color"
            className="stationery-menu__swatch stationery-menu__swatch--auto"
            data-current={current === "" || undefined}
            onClick={() => onChange(key, "")}
            title="The layout's own color"
          >
            {current === "" ? <Check aria-hidden size={12} /> : null}
          </ContextMenu.Item>
          {palette.map((color) => (
            <ContextMenu.Item
              aria-label={color}
              className="stationery-menu__swatch"
              data-current={current === color.toLowerCase() || undefined}
              key={color}
              onClick={() => onChange(key, color)}
              style={{ background: color }}
              title={color}
            >
              {current === color.toLowerCase() ? (
                <Check aria-hidden size={12} />
              ) : null}
            </ContextMenu.Item>
          ))}
        </ContextMenu.Group>
      ) : null}
      <ContextMenu.Item
        className="stationery-menu__item"
        onClick={() => onShow(part)}
      >
        Show its settings
      </ContextMenu.Item>
      {part === PAGE ? null : (
        <ContextMenu.Item
          className="stationery-menu__item"
          onClick={() => onReset(part)}
        >
          Put it back
        </ContextMenu.Item>
      )}
    </ContextMenu.Group>
  );
}
