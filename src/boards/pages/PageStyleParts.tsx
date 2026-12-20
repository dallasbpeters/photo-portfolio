import type { LucideIcon } from "lucide-react";
import {
  createContext,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useRef,
} from "react";
import type { BrandKitDoc } from "../../../config/brandKit.js";

/**
 * The page's brand kit, for the panel's colour pickers: its palette is
 * offered as the kit's own variables, so a colour picked stays tied to it.
 */
export const StyleBrand = createContext<BrandKitDoc | null>(null);

/**
 * What the Style panel is made of (PageStylePanel.tsx): a labelled row,
 * choices side by side, a number in pixels, and a group with its title.
 */

/** One labelled row; `set` marks the label as changed from its default. */
export function Row({
  children,
  label,
  set = false,
}: {
  children: ReactNode;
  label: string;
  set?: boolean;
}) {
  return (
    <div className="style-panel__row">
      <span className="style-panel__label" data-set={set || undefined}>
        {label}
      </span>
      <div className="style-panel__control">{children}</div>
    </div>
  );
}

/** Choices side by side, as words or icons. */
export function Choice<T extends string | number>({
  label,
  onChange,
  options,
  value,
}: {
  label: string;
  onChange: (value: T) => void;
  options: { icon?: LucideIcon; label: string; value: T }[];
  value: T | undefined;
}) {
  return (
    <fieldset aria-label={label} className="style-panel__choice">
      {options.map(({ icon: Icon, label: name, value: v }) => (
        <button
          aria-label={Icon ? name : undefined}
          aria-pressed={v === value}
          key={String(v)}
          onClick={() => onChange(v)}
          title={name}
          type="button"
        >
          {Icon === undefined ? name : <Icon aria-hidden size={14} />}
        </button>
      ))}
    </fieldset>
  );
}

/** A number in pixels; empty clears it. */
/** How far Shift moves a number with an arrow key: ten steps at once. */
const BIG_STEP = 10;

/**
 * A number field's arrow keys. Up and Down move it by one (the field's own
 * doing); with Shift, by ten. An empty field starts from nothing.
 */
export const bumpKey = (
  event: KeyboardEvent<HTMLInputElement>,
  onChange: (value: number) => void,
  min = 0
) => {
  const up = event.key === "ArrowUp";
  if (!((up || event.key === "ArrowDown") && event.shiftKey)) {
    return;
  }
  event.preventDefault();
  const now = event.currentTarget.valueAsNumber;
  const from = Number.isFinite(now) ? now : 0;
  onChange(Math.max(min, from + (up ? BIG_STEP : -BIG_STEP)));
};

export function Pixels({
  label,
  onChange,
  placeholder = "0",
  unit = "px",
  value,
}: {
  label: string;
  onChange: (value: number | undefined) => void;
  placeholder?: string;
  unit?: string;
  value: number | undefined;
}) {
  // Dragged by its unit, as a design tool's number is: a pixel a pixel.
  const drag = useRef<{ from: number; x: number } | null>(null);
  const scrub = (event: PointerEvent<HTMLSpanElement>) => {
    if (drag.current) {
      const moved = Math.round(event.clientX - drag.current.x);
      onChange(Math.max(0, drag.current.from + moved));
    }
  };
  return (
    <label className="style-panel__px">
      <input
        aria-label={label}
        min={0}
        onChange={(e) =>
          onChange(e.target.value === "" ? undefined : e.target.valueAsNumber)
        }
        onKeyDown={(e) => bumpKey(e, onChange)}
        placeholder={placeholder}
        step={1}
        type="number"
        value={value ?? ""}
      />
      <span
        aria-hidden
        className="style-panel__scrub"
        onPointerDown={(event) => {
          event.preventDefault();
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { from: value ?? 0, x: event.clientX };
        }}
        onPointerMove={scrub}
        onPointerUp={() => {
          drag.current = null;
        }}
        title="Drag to change"
      >
        {unit}
      </span>
    </label>
  );
}

/** A group in the panel, its title dotted when something in it is set. */
export function Group({
  children,
  set,
  title,
}: {
  children: ReactNode;
  set: boolean;
  title: string;
}) {
  return (
    <details className="style-panel__group" open>
      <summary>
        {title}
        {set ? (
          <span className="style-panel__dot">
            <span className="style-panel__hidden">Changed</span>
          </span>
        ) : null}
      </summary>
      <div className="style-panel__rows">{children}</div>
    </details>
  );
}
