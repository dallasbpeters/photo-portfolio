import { HugeiconsIcon } from "@hugeicons/react";
import Delete02Icon from "@hugeicons-pro/core-stroke-standard/Delete02Icon";
import PlusSignIcon from "@hugeicons-pro/core-stroke-standard/PlusSignIcon";
import { type CSSProperties, useId, useRef } from "react";
import type { BrandKitDoc } from "../../../config/brandKit.js";
import {
  type KitShadow,
  type KitShadows,
  MAX_SHADOWS,
  shadowName,
} from "../../../config/kitShadows.js";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import "./BrandKitShadows.css";

/**
 * The kit's shadows: one colour (an OKLCH triple, so each layer sets its
 * own alpha) and the named shadows drawn in it. Exported as --shadow-color
 * and --shadow-<name> (config/kitShadows.ts); each is previewed on a card.
 */

const EMPTY: KitShadows = { color: "", shadows: [] };

const STARTER: KitShadow = {
  name: "elevation-low",
  value:
    "0 0.3px 0.3px oklch(var(--shadow-color) / 0.28), 0 1px 1px -3px oklch(var(--shadow-color) / 0.2)",
};

export function BrandKitShadows({
  doc,
  effective,
  onChange,
}: {
  doc: BrandKitDoc;
  /** The kit as it resolves, parent included: what a sub-brand inherits. */
  effective: BrandKitDoc;
  onChange: (next: BrandKitDoc) => void;
}) {
  const own = doc.shadows;
  const shown = own ?? effective.shadows ?? EMPTY;
  const inherited = !own && Boolean(effective.shadows);
  const set = (next: KitShadows) =>
    onChange({
      ...doc,
      shadows: next.color || next.shadows.length > 0 ? next : null,
    });
  const setShadow = (index: number, change: Partial<KitShadow>) =>
    set({
      ...shown,
      shadows: shown.shadows.map((shadow, i) =>
        i === index ? { ...shadow, ...change } : shadow
      ),
    });
  const colorId = useId();
  // One stable key per row, kept in step with adds and removals, so editing
  // a name does not remount its row and drop focus.
  const rowKeys = useRef<string[]>([]);
  const nextRowKey = useRef(0);
  while (rowKeys.current.length < shown.shadows.length) {
    rowKeys.current.push(`shadow-${nextRowKey.current}`);
    nextRowKey.current += 1;
  }
  rowKeys.current.length = shown.shadows.length;
  const rows = shown.shadows.map((shadow, index) => ({
    rowKey: rowKeys.current[index],
    shadow,
  }));
  const removeShadow = (index: number) => {
    rowKeys.current.splice(index, 1);
    set({
      ...shown,
      shadows: shown.shadows.filter((_, j) => j !== index),
    });
  };
  const previewStyle = (value: string) =>
    ({
      "--shadow-color": shown.color || "0% 0 0",
      boxShadow: value,
    }) as CSSProperties;

  return (
    <div className="stack stack--snug">
      <p className="brand-kit__hint">
        One shadow colour and the shadows drawn in it. Exported as
        --shadow-color and --shadow-name; write each layer's colour as
        oklch(var(--shadow-color) / alpha).
        {inherited
          ? " These come from the parent brand: edit to make them this brand's."
          : ""}
      </p>
      <label className="brand-kit-shadows__field" htmlFor={colorId}>
        <span className="admin-caps">Shadow colour (OKLCH, no oklch( ))</span>
        <Input
          id={colorId}
          onChange={(e) => set({ ...shown, color: e.target.value })}
          placeholder="25.83% 0.0045 131.41"
          value={shown.color}
        />
      </label>
      <ul className="brand-kit-shadows__list">
        {rows.map(({ rowKey, shadow }, i) => (
          <li className="brand-kit-shadows__item" key={rowKey}>
            <div
              aria-hidden="true"
              className="brand-kit-shadows__preview"
              style={previewStyle(shadow.value)}
            />
            <div className="brand-kit-shadows__fields">
              <Input
                aria-label="Shadow name"
                onBlur={(e) =>
                  setShadow(i, { name: shadowName(e.target.value) })
                }
                onChange={(e) => setShadow(i, { name: e.target.value })}
                placeholder="elevation-low"
                value={shadow.name}
              />
              <textarea
                aria-label={`--shadow-${shadow.name} value`}
                className="brand-kit-shadows__value"
                onChange={(e) => setShadow(i, { value: e.target.value })}
                rows={4}
                value={shadow.value}
              />
            </div>
            <Button
              aria-label={`Remove ${shadow.name}`}
              onClick={() => removeShadow(i)}
              size="icon-sm"
              variant="ghost"
            >
              <HugeiconsIcon icon={Delete02Icon} />
            </Button>
          </li>
        ))}
      </ul>
      {shown.shadows.length < MAX_SHADOWS ? (
        <div>
          <Button
            onClick={() =>
              set({ ...shown, shadows: [...shown.shadows, STARTER] })
            }
            size="sm"
            variant="outline"
          >
            <HugeiconsIcon icon={PlusSignIcon} />
            Add shadow
          </Button>
        </div>
      ) : null}
    </div>
  );
}
