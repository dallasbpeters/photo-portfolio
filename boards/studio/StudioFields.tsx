import { ChevronDown } from "lucide-react";
import { type ReactNode, useId, useState } from "react";
import type { StudioSection } from "./types";
import "./StudioFields.css";

/**
 * The Studio panel's controls, laid out as Pryzm lays out its props: the
 * name on the left, the number in a box you can type in, and the slider
 * beside it; on and off as a switch; settings grouped in sections that fold.
 */

/** How many decimals a step shows: 0.05 shows two, 1 none. */
const decimalsOf = (step: number) => {
  const [, fraction = ""] = String(step).split(".");
  return Math.min(3, fraction.length);
};

export function RangeField({
  label,
  max,
  min,
  onChange,
  step = 1,
  value,
}: {
  label: string;
  max: number;
  min: number;
  onChange: (next: number) => void;
  step?: number;
  value: number;
}) {
  const id = useId();
  const places = decimalsOf(step);
  const shown = value.toFixed(places);
  // What is being typed, kept as text until it is a number in range.
  const [typing, setTyping] = useState<string | null>(null);
  const commit = (raw: string) => {
    const n = Number(raw);
    if (raw.trim() !== "" && Number.isFinite(n)) {
      onChange(Math.min(max, Math.max(min, n)));
    }
    setTyping(null);
  };
  return (
    <div className="studio__field studio__field--range">
      <label htmlFor={id}>{label}</label>
      <input
        aria-label={`${label} value`}
        className="studio__number"
        inputMode="decimal"
        onBlur={(e) => commit(e.target.value)}
        onChange={(e) => setTyping(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            commit(e.currentTarget.value);
          }
        }}
        type="text"
        value={typing ?? shown}
      />
      <input
        className="studio__slider"
        id={id}
        max={max}
        min={min}
        onChange={(e) => onChange(Number(e.target.value))}
        step={step}
        style={{
          ["--fill" as string]: `${((value - min) / (max - min || 1)) * 100}%`,
        }}
        type="range"
        value={value}
      />
    </div>
  );
}

export function SwitchField({
  checked,
  label,
  onChange,
}: {
  checked: boolean;
  label: string;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="studio__field studio__field--switch">
      <span>{label}</span>
      <button
        aria-checked={checked}
        aria-label={label}
        className="studio__switch"
        onClick={() => onChange(!checked)}
        role="switch"
        type="button"
      >
        <span className="studio__switch-knob" />
      </button>
    </div>
  );
}

/**
 * A folding section: its title, what it does, its Enable switch, and its
 * settings, which wait on the switch.
 */
export function SectionFold({
  children,
  enabled,
  onEnable,
  section,
}: {
  children: ReactNode;
  enabled: boolean;
  onEnable: (next: boolean) => void;
  section: StudioSection;
}) {
  return (
    <details
      className="studio-section"
      data-section={section.id}
      open={section.open}
    >
      <summary className="studio-section__head">
        {section.title}
        {section.enable && enabled ? (
          <span aria-hidden className="studio-section__on" />
        ) : null}
        <ChevronDown
          aria-hidden
          className="studio-section__chevron"
          size={14}
        />
      </summary>
      <div className="studio-section__body">
        {section.blurb ? (
          <p className="studio-section__blurb">{section.blurb}</p>
        ) : null}
        {section.enable ? (
          <SwitchField checked={enabled} label="Enable" onChange={onEnable} />
        ) : null}
        {enabled ? children : null}
      </div>
    </details>
  );
}
