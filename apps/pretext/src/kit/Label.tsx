import type { ComponentPropsWithoutRef, ReactNode } from "react";
import "./Label.css";

/** Every label variant the brand-kit doc has. */
export const LABEL_VARIANTS = ["label"] as const;
export type LabelVariant = (typeof LABEL_VARIANTS)[number];

export interface LabelProps extends ComponentPropsWithoutRef<"label"> {
  children?: ReactNode;
  /** Marks the field as required; the asterisk is hidden from screen readers. */
  required?: boolean;
  variant?: LabelVariant;
}

/** Form label from the brand kit. Pass `htmlFor` to tie it to its field. */
export function Label({
  children = "Label",
  className,
  required = false,
  variant = "label",
  ...rest
}: LabelProps) {
  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: callers pass htmlFor or nest the control
    <label
      {...rest}
      className={["label", `label--${variant}`, className]
        .filter(Boolean)
        .join(" ")}
    >
      {children}
      {required ? (
        <span aria-hidden="true" className="label__required">
          {" *"}
        </span>
      ) : null}
    </label>
  );
}
