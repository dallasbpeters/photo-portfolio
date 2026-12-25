import { type ReactNode, useId } from "react";
import { Input } from "../ui/input";
import { OptionSelect, type SelectOption } from "../ui/option-select";

/**
 * The small fields the resume editor is made of: a label over a control, in
 * one look, so the words form and the inspector read the same.
 */

export function Field({
  children,
  hint,
  htmlFor,
  label,
}: {
  children: ReactNode;
  hint?: ReactNode;
  htmlFor?: string;
  label: string;
}) {
  return (
    <div className="resume-field">
      <label className="resume-field__label" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {hint ? <p className="resume-field__hint">{hint}</p> : null}
    </div>
  );
}

export function TextField({
  face,
  hint,
  label,
  onChange,
  placeholder,
  type = "text",
  value,
}: {
  face?: "mono" | "sans";
  hint?: ReactNode;
  label: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: "text" | "month" | "url" | "email";
  value: string;
}) {
  const id = useId();
  return (
    <Field hint={hint} htmlFor={id} label={label}>
      <Input
        face={face}
        id={id}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        type={type}
        value={value}
      />
    </Field>
  );
}

export function AreaField({
  hint,
  label,
  onChange,
  rows = 4,
  value,
}: {
  hint?: ReactNode;
  label: string;
  onChange: (value: string) => void;
  rows?: number;
  value: string;
}) {
  const id = useId();
  return (
    <Field hint={hint} htmlFor={id} label={label}>
      <textarea
        className="resume-field__area"
        id={id}
        onChange={(event) => onChange(event.target.value)}
        rows={rows}
        value={value}
      />
    </Field>
  );
}

/** A list of lines, one to a row of the box: bullets, or a group's skills. */
export function LinesField({
  hint = "One to a line.",
  label,
  onChange,
  value,
}: {
  hint?: ReactNode;
  label: string;
  onChange: (value: string[]) => void;
  value: string[];
}) {
  return (
    <AreaField
      hint={hint}
      label={label}
      onChange={(text) => onChange(text.split("\n"))}
      rows={Math.max(3, value.length + 1)}
      value={value.join("\n")}
    />
  );
}

export function ChoiceField({
  hint,
  label,
  onChange,
  options,
  placeholder,
  value,
}: {
  hint?: ReactNode;
  label: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  value: string;
}) {
  const id = useId();
  return (
    <Field hint={hint} htmlFor={id} label={label}>
      <OptionSelect
        id={id}
        onValueChange={onChange}
        options={options}
        placeholder={placeholder}
        tone="inherit"
        value={value}
        width="full"
      />
    </Field>
  );
}

export function CheckField({
  checked,
  label,
  onChange,
}: {
  checked: boolean;
  label: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="resume-field__check">
      <input
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        type="checkbox"
      />
      {label}
    </label>
  );
}
