import type * as React from "react";
import { useEffect, useRef } from "react";
import "./Checkbox.css";

export const CHECKBOX_VARIANTS = ["primary"] as const;

export type CheckboxVariant = (typeof CHECKBOX_VARIANTS)[number];

export interface CheckboxProps
  extends Omit<React.ComponentProps<"input">, "type" | "ref" | "children"> {
  /** Visible label. When omitted, pass aria-label. */
  children?: React.ReactNode;
  /** Shows the mixed state (aria-checked="mixed"). */
  indeterminate?: boolean;
  /** Convenience change handler that receives the new checked state. */
  onCheckedChange?: (checked: boolean) => void;
  variant?: CheckboxVariant;
}

/** Checkbox, from the brand kit ("Checkbox · Primary"). A native checkbox, so Space toggles and it submits with forms. */
export function Checkbox({
  children,
  className,
  disabled,
  indeterminate = false,
  onChange,
  onCheckedChange,
  variant = "primary",
  ...rest
}: CheckboxProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.indeterminate = indeterminate;
    }
  }, [indeterminate]);

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    onChange?.(event);
    onCheckedChange?.(event.currentTarget.checked);
  };

  return (
    <label
      className={[
        "checkbox",
        `checkbox--${variant}`,
        disabled ? "checkbox--disabled" : null,
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <input
        {...rest}
        aria-checked={indeterminate ? "mixed" : undefined}
        className="checkbox__input"
        disabled={disabled}
        onChange={handleChange}
        ref={inputRef}
        type="checkbox"
      />
      {children}
    </label>
  );
}
