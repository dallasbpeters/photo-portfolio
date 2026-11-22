import type { ComponentPropsWithoutRef } from "react";
import "./Divider.css";

/** Every divider variant the brand-kit doc has. */
export const DIVIDER_VARIANTS = ["divider"] as const;
export type DividerVariant = (typeof DIVIDER_VARIANTS)[number];

export interface DividerProps
  extends Omit<ComponentPropsWithoutRef<"hr">, "children"> {
  orientation?: "horizontal" | "vertical";
  variant?: DividerVariant;
}

/** Hairline rule from the brand kit. Vertical stretches to its row. */
export function Divider({
  className,
  orientation = "horizontal",
  variant = "divider",
  ...rest
}: DividerProps) {
  return (
    <hr
      {...rest}
      aria-orientation={orientation === "vertical" ? "vertical" : undefined}
      className={[
        "divider",
        `divider--${variant}`,
        orientation === "vertical" && "divider--vertical",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    />
  );
}
