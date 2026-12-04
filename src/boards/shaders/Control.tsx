import type { JSX } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select";
import { ColorWell } from "../ColorWell";
import { ImageControl } from "./ImageControl";
import { ShapeControl } from "./ShapeControl";
import type { ControlType, ShaderProp } from "./shaderConfig";
import {
  FontFamilyControl,
  FontWeightControl,
  TextControl,
} from "./TextControls";
import { VideoControl } from "./VideoControl";
import "./Control.css";

/**
 * One editable property of a shader layer.
 *
 * Split out of ShaderControls.tsx, which was at the size ceiling and needed
 * room to tell the truth about a wired image. These are the leaves — a slider,
 * a swatch, a select — and none of them knows anything about the stack they sit
 * in, which is why they were the safe half to move.
 */

export interface ControlProps {
  onChange: (value: unknown) => void;
  prop: ShaderProp;
  value: unknown;
}

/** Same, with the default already applied so each control reads one value. */
interface ResolvedControlProps {
  current: unknown;
  onChange: (value: unknown) => void;
  prop: ShaderProp;
}

const asNumber = (value: unknown, fallback: number): number => {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};

function RangeControl({ onChange, prop, current }: ResolvedControlProps) {
  {
    const min = prop.min ?? 0;
    const max = prop.max ?? 1;
    const n = asNumber(current, asNumber(prop.default, min));
    return (
      <label className="control--stacked">
        <span className="control__label-row">
          {prop.label}
          <span className="control__value">{n}</span>
        </span>
        <input
          className="control__range"
          max={max}
          min={min}
          onChange={(e) => onChange(Number(e.target.value))}
          onPointerDown={(e) => e.stopPropagation()}
          step={prop.step ?? (max - min) / 100}
          type="range"
          value={n}
        />
      </label>
    );
  }
}

function ColorControl({ onChange, prop, current }: ResolvedControlProps) {
  {
    const hex = typeof current === "string" ? current : "#ffffff";
    return (
      <span className="control--inline">
        {prop.label}
        <ColorWell
          alpha={false}
          label={prop.label}
          onChange={onChange}
          value={hex}
        />
      </span>
    );
  }
}

function SelectControl({ onChange, prop, current }: ResolvedControlProps) {
  return (
    <div className="control--stacked">
      <span className="control__label">{prop.label}</span>
      <Select
        items={prop.options}
        onValueChange={(value) => {
          if (value !== null) {
            onChange(value);
          }
        }}
        value={typeof current === "string" ? current : ""}
      >
        <SelectTrigger
          aria-label={prop.label}
          onPointerDown={(e) => e.stopPropagation()}
          size="sm"
          tone="board"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent onPointerDown={(e) => e.stopPropagation()}>
          {prop.options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function CheckboxControl({ onChange, prop, current }: ResolvedControlProps) {
  return (
    <label className="control--inline">
      {prop.label}
      <input
        checked={current === true}
        className="control__checkbox"
        onChange={(e) => onChange(e.target.checked)}
        onPointerDown={(e) => e.stopPropagation()}
        type="checkbox"
      />
    </label>
  );
}

/** Two numbers in 0–1 space; one pair of fields rather than a bespoke pad. */
function PositionControl({ onChange, prop, current }: ResolvedControlProps) {
  {
    const point = (current ?? { x: 0.5, y: 0.5 }) as { x?: number; y?: number };
    return (
      <div className="control--stacked">
        <span className="control__label">{prop.label}</span>
        <div className="control__pair">
          {(["x", "y"] as const).map((axis) => (
            <input
              className="control__field control__field--numeric"
              key={axis}
              onChange={(e) =>
                onChange({ ...point, [axis]: Number(e.target.value) })
              }
              onPointerDown={(e) => e.stopPropagation()}
              step={0.01}
              type="number"
              value={asNumber(point[axis], 0.5)}
            />
          ))}
        </div>
      </div>
    );
  }
}

function OriginControl({ onChange, prop, current }: ResolvedControlProps) {
  {
    const ORIGINS = [
      "top-left",
      "top",
      "top-right",
      "left",
      "center",
      "right",
      "bottom-left",
      "bottom",
      "bottom-right",
    ];
    return (
      <div className="control--stacked">
        <span className="control__label">{prop.label}</span>
        <Select
          onValueChange={(value) => {
            if (value !== null) {
              onChange(value);
            }
          }}
          value={typeof current === "string" ? current : "center"}
        >
          <SelectTrigger
            aria-label={prop.label}
            onPointerDown={(e) => e.stopPropagation()}
            size="sm"
            tone="board"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent onPointerDown={(e) => e.stopPropagation()}>
            {ORIGINS.map((origin) => (
              <SelectItem key={origin} value={origin}>
                {origin}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    );
  }
}

function GradientControl({ onChange, prop, current }: ResolvedControlProps) {
  {
    const stops = Array.isArray(current)
      ? (current as { color: string; position: number }[])
      : [];
    return (
      <div className="control--stacked">
        <span className="control__label">{prop.label}</span>
        {stops.length === 0 ? (
          <button
            className="control__add"
            onClick={() =>
              onChange([
                { color: "#ffffff", position: 0 },
                { color: "#000000", position: 1 },
              ])
            }
            onPointerDown={(e) => e.stopPropagation()}
            type="button"
          >
            Add gradient
          </button>
        ) : (
          stops.map((stop, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: a gradient stop has no identity but its place in the ramp — two stops may share a color and a position, and reordering is what editing one means
            <div className="control__row" key={index}>
              <ColorWell
                alpha={false}
                label={`Stop ${index + 1} color`}
                onChange={(color) => {
                  const next = [...stops];
                  next[index] = { ...stop, color };
                  onChange(next);
                }}
                value={stop.color}
              />
              <input
                className="control__field control__field--numeric"
                max={1}
                min={0}
                onChange={(e) => {
                  const next = [...stops];
                  next[index] = { ...stop, position: Number(e.target.value) };
                  onChange(next);
                }}
                onPointerDown={(e) => e.stopPropagation()}
                step={0.01}
                type="number"
                value={stop.position}
              />
            </div>
          ))
        )}
      </div>
    );
  }
}

/**
 * One parameter, drawn by whichever control its metadata asks for.
 *
 * A lookup rather than a chain of branches: the registry names the control, so
 * dispatching on that name keeps each control small and makes an unhandled type
 * a missing entry rather than a fallthrough.
 */
const CONTROLS: Partial<
  Record<ControlType, (props: ResolvedControlProps) => JSX.Element>
> = {
  checkbox: CheckboxControl,
  color: ColorControl,
  "font-family": FontFamilyControl,
  "font-weight": FontWeightControl,
  "gradient-stops": GradientControl,
  "image-upload": ImageControl,
  origin: OriginControl,
  position: PositionControl,
  range: RangeControl,
  select: SelectControl,
  shape: ({ current, onChange, prop }) => (
    <ShapeControl current={current} label={prop.label} onChange={onChange} />
  ),
  text: TextControl,
  "video-upload": VideoControl,
};

export function Control({ onChange, prop, value }: ControlProps) {
  const Chosen = CONTROLS[prop.control];
  const current = value === undefined ? prop.default : value;
  if (!Chosen) {
    return (
      <p className="control__unsupported">{prop.label} — not editable here</p>
    );
  }
  return <Chosen current={current} onChange={onChange} prop={prop} />;
}
