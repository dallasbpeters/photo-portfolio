import type { ReactNode } from "react";
import { FONT_CHOICES } from "../../../config/theme";
import { ColorWell } from "../../boards/ColorWell";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { OptionSelect } from "../ui/option-select";

/** A labelled control in the designer's panels. */
export function ResumeField({
  children,
  label,
  wide = false,
}: {
  children: ReactNode;
  label: string;
  wide?: boolean;
}) {
  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: the control is the child
    <label className={`cv-field ${wide ? "cv-field--wide" : ""}`}>
      <span className="cv-field__label">{label}</span>
      {children}
    </label>
  );
}

export function ResumeText({
  label,
  onChange,
  placeholder,
  value,
  wide,
}: {
  label: string;
  onChange: (value: string) => void;
  placeholder?: string;
  value: string;
  wide?: boolean;
}) {
  return (
    <ResumeField label={label} wide={wide}>
      <Input
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        value={value}
      />
    </ResumeField>
  );
}

export function ResumeTextArea({
  hint,
  label,
  onChange,
  placeholder,
  rows = 4,
  value,
}: {
  hint?: string;
  label: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rows?: number;
  value: string;
}) {
  return (
    <ResumeField label={label} wide>
      <textarea
        className="admin-control cv-field__area"
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={rows}
        value={value}
      />
      {hint ? <span className="cv-field__hint">{hint}</span> : null}
    </ResumeField>
  );
}

export function ResumeRange({
  format = (v) => String(v),
  label,
  max,
  min,
  onChange,
  step,
  value,
}: {
  format?: (value: number) => string;
  label: string;
  max: number;
  min: number;
  onChange: (value: number) => void;
  step: number;
  value: number;
}) {
  return (
    <ResumeField label={label}>
      <span className="cv-range">
        <input
          className="cv-range__slider"
          max={max}
          min={min}
          onChange={(e) => onChange(Number(e.target.value))}
          step={step}
          type="range"
          value={value}
        />
        <output className="cv-range__value">{format(value)}</output>
      </span>
    </ResumeField>
  );
}

/** Two to four choices as a row of buttons, the chosen one pressed. */
export function ResumeChoice<T extends string>({
  label,
  labels,
  onChange,
  options,
  value,
}: {
  label: string;
  labels: Record<T, string>;
  onChange: (value: T) => void;
  options: readonly T[];
  value: T;
}) {
  return (
    <div className="cv-field cv-field--wide">
      <span className="cv-field__label">{label}</span>
      <fieldset className="cv-choice">
        <legend className="cv-choice__legend">{label}</legend>
        {options.map((option) => (
          <Button
            aria-pressed={option === value}
            key={option}
            onClick={() => onChange(option)}
            size="xs"
            type="button"
            variant={option === value ? "selected" : "ghost"}
          >
            {labels[option]}
          </Button>
        ))}
      </fieldset>
    </div>
  );
}

export function ResumeColor({
  label,
  onChange,
  value,
}: {
  label: string;
  onChange: (value: string) => void;
  value: string;
}) {
  return (
    <div className="cv-color">
      <ColorWell
        alpha={false}
        label={label}
        noVars
        onChange={onChange}
        value={value}
      />
      <span className="cv-color__label">{label}</span>
    </div>
  );
}

const FONT_OPTIONS = FONT_CHOICES.filter((font) => font.id !== "exposure").map(
  (font) => ({ label: font.label, value: font.id })
);

export function ResumeFont({
  label,
  onChange,
  value,
}: {
  label: string;
  onChange: (value: string) => void;
  value: string;
}) {
  return (
    <ResumeField label={label}>
      <OptionSelect
        aria-label={label}
        onValueChange={onChange}
        options={FONT_OPTIONS}
        value={value}
      />
    </ResumeField>
  );
}
