import { Button } from "@/components/ui/button";
import {
  DEFAULT_SHADOW,
  type StackAlign,
  type StackConfig,
  type StackPadding,
  type StackShadow,
  stackOf,
} from "../../../config/stackLayout";
import type { BoardItem } from "../../types";
import { ColorWell } from "../ColorWell";
import { type DrawingConfig, isTransparent, NO_FILL } from "../drawing/drawing";
import { sideWidthOf } from "../drawing/shapePaint";
import "./StackControls.css";

/**
 * The settings of an auto-layout stack: which way it runs, how its items
 * line up, the gap between them and the padding around them, and the box's
 * fill, border, corners and shadow.
 */

const ALIGNS: [StackAlign, string][] = [
  ["start", "Start"],
  ["center", "Centre"],
  ["end", "End"],
];

/**
 * The colour a border takes when a width is set with none: the brand ink,
 * which shows on the light editor where white would not.
 */
const FIRST_BORDER = "#041045";

const SIDES: (keyof StackPadding)[] = ["top", "right", "bottom", "left"];
const SIDE_LABEL: Record<keyof StackPadding, string> = {
  bottom: "Bottom",
  left: "Left",
  right: "Right",
  top: "Top",
};

function NumberField({
  label,
  min = 0,
  onChange,
  value,
}: {
  label: string;
  min?: number;
  onChange: (value: number) => void;
  value: number;
}) {
  return (
    <label className="stack-controls__field">
      <span className="stack-controls__label">{label}</span>
      <input
        className="stack-controls__number"
        min={min}
        onChange={(e) => {
          const n = Number(e.target.value);
          if (Number.isFinite(n)) {
            onChange(Math.max(min, n));
          }
        }}
        type="number"
        value={Math.round(value * 10) / 10}
      />
    </label>
  );
}

function Toggle({
  children,
  label,
  onClick,
  pressed,
}: {
  children: string;
  label?: string;
  onClick: () => void;
  pressed: boolean;
}) {
  return (
    <Button
      aria-pressed={pressed}
      onClick={onClick}
      size="xs"
      title={label}
      type="button"
      variant={pressed ? "selected" : "ghost"}
    >
      {children}
    </Button>
  );
}

export function StackControls({
  item,
  onPatch,
}: {
  item: BoardItem;
  onPatch: (patch: Partial<BoardItem>) => void;
}) {
  const stack = stackOf(item);
  if (!stack) {
    return null;
  }
  const config = item.config as unknown as DrawingConfig;
  const write = (next: Partial<DrawingConfig>, layout?: Partial<StackConfig>) =>
    onPatch({
      config: {
        ...item.config,
        ...next,
        stack: { ...stack, ...layout },
      },
    });
  const setLayout = (layout: Partial<StackConfig>) => write({}, layout);
  const setPadding = (side: keyof StackPadding, value: number) =>
    setLayout({ padding: { ...stack.padding, [side]: value } });
  const borderOf = (side: keyof StackPadding) => sideWidthOf(config, side);
  const borders = {
    bottom: borderOf("bottom"),
    left: borderOf("left"),
    right: borderOf("right"),
    top: borderOf("top"),
  };
  /** Each side its own width; a width with no colour brings one. */
  const setBorder = (next: Record<keyof StackPadding, number>) =>
    write({
      borderSides: undefined,
      borderWidths: next,
      stroke: isTransparent(config.stroke) ? FIRST_BORDER : config.stroke,
      strokeWidth: Math.max(...Object.values(next)),
    });
  const setShadow = (patch: Partial<StackShadow>) =>
    setLayout({ shadow: { ...(stack.shadow ?? DEFAULT_SHADOW), ...patch } });

  return (
    <div className="stack-controls">
      <fieldset className="stack-controls__row">
        <legend className="stack-controls__heading">Auto layout</legend>
        <Toggle
          label="Stack top to bottom"
          onClick={() => setLayout({ direction: "vertical" })}
          pressed={stack.direction === "vertical"}
        >
          Down
        </Toggle>
        <Toggle
          label="Stack left to right"
          onClick={() => setLayout({ direction: "horizontal" })}
          pressed={stack.direction === "horizontal"}
        >
          Across
        </Toggle>
        <span className="stack-controls__divider" />
        {ALIGNS.map(([align, label]) => (
          <Toggle
            key={align}
            label={`Line items up at the ${label.toLowerCase()}`}
            onClick={() => setLayout({ align })}
            pressed={stack.align === align}
          >
            {label}
          </Toggle>
        ))}
        <NumberField
          label="Gap"
          onChange={(gap) => setLayout({ gap })}
          value={stack.gap}
        />
      </fieldset>

      <fieldset className="stack-controls__row">
        <legend className="stack-controls__heading">Padding</legend>
        <NumberField
          label="All"
          onChange={(all) =>
            setLayout({
              padding: { bottom: all, left: all, right: all, top: all },
            })
          }
          value={stack.padding.top}
        />
        {SIDES.map((side) => (
          <NumberField
            key={side}
            label={SIDE_LABEL[side]}
            onChange={(value) => setPadding(side, value)}
            value={stack.padding[side]}
          />
        ))}
      </fieldset>

      <fieldset className="stack-controls__row">
        <legend className="stack-controls__heading">Box</legend>
        <span className="stack-controls__field">
          <span className="stack-controls__label">Background</span>
          <ColorWell
            allowNone
            bindPalette
            label="Background"
            onChange={(fill) => write({ fill })}
            value={config.fill ?? NO_FILL}
          />
        </span>
        <span className="stack-controls__field">
          <span className="stack-controls__label">Border</span>
          <ColorWell
            allowNone
            bindPalette
            label="Border"
            onChange={(stroke) =>
              write({
                stroke,
                strokeWidth: config.strokeWidth > 0 ? config.strokeWidth : 1,
              })
            }
            value={config.strokeWidth > 0 ? config.stroke : NO_FILL}
          />
        </span>
        <NumberField
          label="Corners"
          onChange={(radius) => write({ radius })}
          value={config.radius ?? 0}
        />
      </fieldset>

      <fieldset className="stack-controls__row">
        <legend className="stack-controls__heading">Border width</legend>
        <NumberField
          label="All"
          onChange={(all) =>
            setBorder({ bottom: all, left: all, right: all, top: all })
          }
          value={borderOf("top")}
        />
        {SIDES.map((side) => (
          <NumberField
            key={side}
            label={SIDE_LABEL[side]}
            onChange={(value) => setBorder({ ...borders, [side]: value })}
            value={borderOf(side)}
          />
        ))}
      </fieldset>

      <fieldset className="stack-controls__row">
        <legend className="stack-controls__heading">Shadow</legend>
        <Toggle
          label={stack.shadow ? "Take the shadow off" : "Add a shadow"}
          onClick={() =>
            setLayout({ shadow: stack.shadow ? null : DEFAULT_SHADOW })
          }
          pressed={stack.shadow !== null}
        >
          {stack.shadow ? "On" : "Off"}
        </Toggle>
        {stack.shadow ? (
          <>
            <NumberField
              label="X"
              min={-500}
              onChange={(x) => setShadow({ x })}
              value={stack.shadow.x}
            />
            <NumberField
              label="Y"
              min={-500}
              onChange={(y) => setShadow({ y })}
              value={stack.shadow.y}
            />
            <NumberField
              label="Blur"
              onChange={(blur) => setShadow({ blur })}
              value={stack.shadow.blur}
            />
            <span className="stack-controls__field">
              <span className="stack-controls__label">Colour</span>
              <ColorWell
                label="Shadow colour"
                onChange={(color) => setShadow({ color })}
                value={stack.shadow.color}
              />
            </span>
          </>
        ) : null}
      </fieldset>
    </div>
  );
}
