import { X } from "lucide-react";
import { createPortal } from "react-dom";
import {
  DEFAULT_ITEM_SHADOW,
  type ItemShadow,
  presetOf,
  SHADOW_BOUNDS,
  SHADOW_PRESETS,
} from "../../../config/itemShadow";
import type { BoardItem } from "../../types";
import { ColorWell } from "../ColorWell";
import { layerShadow, withShadow } from "./layerShadow";
import "./ShadowPanel.css";

const HEX6 = /^#[0-9a-f]{6}/i;

type NumberKey = "x" | "y" | "blur" | "spread";
const FIELDS: { key: NumberKey; label: string }[] = [
  { key: "x", label: "X" },
  { key: "y", label: "Y" },
  { key: "blur", label: "Blur" },
  { key: "spread", label: "Spread" },
];

function ShadowNumber({
  label,
  max,
  min,
  onChange,
  value,
}: {
  label: string;
  max: number;
  min: number;
  onChange: (value: number) => void;
  value: number;
}) {
  const set = (raw: string) => {
    const n = Number(raw);
    if (raw !== "" && Number.isFinite(n)) {
      onChange(Math.min(max, Math.max(min, Math.round(n))));
    }
  };
  return (
    <label className="shadow-panel__field">
      <span className="shadow-panel__label">{label}</span>
      <input
        aria-label={`${label} slider`}
        className="shadow-panel__range"
        max={max}
        min={min}
        onChange={(e) => set(e.target.value)}
        type="range"
        value={value}
      />
      <input
        className="shadow-panel__number"
        max={max}
        min={min}
        onChange={(e) => set(e.target.value)}
        type="number"
        value={value}
      />
      <span className="shadow-panel__unit">px</span>
    </label>
  );
}

/**
 * An object's drop shadow: presets None to XL, then X, Y, blur, spread,
 * color and opacity. Fixed to the right edge like the filter panel, so it
 * never covers the object it changes. Every change applies as it is made.
 */
export function ShadowPanel({
  item,
  onClose,
  onPatch,
}: {
  item: BoardItem;
  onClose: () => void;
  onPatch: (patch: Partial<BoardItem>) => void;
}) {
  const shadow = layerShadow(item);
  const picked = presetOf(shadow);
  const set = (next: ItemShadow | null) => onPatch(withShadow(item, next));
  const change = (patch: Partial<ItemShadow>) =>
    set({ ...(shadow ?? DEFAULT_ITEM_SHADOW), ...patch });
  const opacity = Math.round((shadow?.opacity ?? 0) * 100);
  return createPortal(
    // Rendered from inside an item's chrome: a press here must not reach it.
    // biome-ignore lint/a11y/noNoninteractiveElementInteractions: only stops events reaching the board item
    <aside
      aria-label="Shadow"
      className="shadow-panel"
      data-surface="board"
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
    >
      <header className="shadow-panel__head">
        <strong>Shadow</strong>
        <button
          aria-label="Close shadow"
          className="shadow-panel__close"
          onClick={onClose}
          type="button"
        >
          <X aria-hidden size={15} />
        </button>
      </header>
      <div className="shadow-panel__body">
        <fieldset className="shadow-panel__presets">
          <legend className="shadow-panel__heading">Presets</legend>
          <button
            aria-pressed={picked === "none"}
            className="shadow-panel__preset"
            onClick={() => set(null)}
            type="button"
          >
            None
          </button>
          {SHADOW_PRESETS.map((p) => (
            <button
              aria-pressed={picked === p.id}
              className="shadow-panel__preset"
              key={p.id}
              onClick={() => set(p.shadow)}
              type="button"
            >
              <span
                aria-hidden
                className="shadow-panel__swatch"
                data-size={p.id}
              />
              {p.label}
            </button>
          ))}
        </fieldset>
        {shadow ? (
          <div className="shadow-panel__custom">
            <p className="shadow-panel__heading">
              {picked && picked !== "none" ? "Adjust" : "Custom"}
            </p>
            {FIELDS.map(({ key, label }) => (
              <ShadowNumber
                key={key}
                label={label}
                max={SHADOW_BOUNDS[key][1]}
                min={SHADOW_BOUNDS[key][0]}
                onChange={(value) => change({ [key]: value })}
                value={shadow[key]}
              />
            ))}
            <div className="shadow-panel__field">
              <span className="shadow-panel__label">Color</span>
              <ColorWell
                alpha={false}
                label="Shadow color"
                noVars
                onChange={(color) => {
                  const hex = HEX6.exec(color)?.[0];
                  if (hex) {
                    change({ color: hex.toLowerCase() });
                  }
                }}
                value={shadow.color}
              />
            </div>
            <label className="shadow-panel__field">
              <span className="shadow-panel__label">Opacity</span>
              <input
                aria-label="Opacity slider"
                className="shadow-panel__range"
                max={100}
                min={0}
                onChange={(e) =>
                  change({ opacity: Number(e.target.value) / 100 })
                }
                type="range"
                value={opacity}
              />
              <input
                className="shadow-panel__number"
                max={100}
                min={0}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (e.target.value !== "" && Number.isFinite(n)) {
                    change({ opacity: Math.min(100, Math.max(0, n)) / 100 });
                  }
                }}
                type="number"
                value={opacity}
              />
              <span className="shadow-panel__unit">%</span>
            </label>
          </div>
        ) : (
          <p className="shadow-panel__hint">
            Pick a size to add a shadow, then adjust it.
          </p>
        )}
      </div>
    </aside>,
    document.body
  );
}
