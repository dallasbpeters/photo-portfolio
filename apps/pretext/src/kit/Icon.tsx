import type { ComponentPropsWithoutRef, ReactNode } from "react";
import "./Icon.css";

/** Every icon variant the brand-kit doc has ("Icon · Brand Icon"). */
export const ICON_VARIANTS = ["brand-icon"] as const;
export type IconVariant = (typeof ICON_VARIANTS)[number];

export interface IconProps
  extends Omit<ComponentPropsWithoutRef<"span">, "children"> {
  /** The glyph: an svg, a HugeiconsIcon, or an img. */
  children: ReactNode;
  /**
   * Accessible name. Give one when the icon carries meaning on its own;
   * omit it for decoration beside text, and the icon is hidden.
   */
  label?: string;
  variant?: IconVariant;
}

/** Icon frame from the brand kit: 4px padding, ink colour, no chrome. */
export function Icon({
  children,
  className,
  label,
  variant = "brand-icon",
  ...rest
}: IconProps) {
  const classNames = ["icon", `icon--${variant}`, className]
    .filter(Boolean)
    .join(" ");
  if (label) {
    return (
      <span {...rest} aria-label={label} className={classNames} role="img">
        {children}
      </span>
    );
  }
  return (
    <span {...rest} aria-hidden="true" className={classNames}>
      {children}
    </span>
  );
}
