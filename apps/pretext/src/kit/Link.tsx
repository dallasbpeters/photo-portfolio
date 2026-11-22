import type * as React from "react";
import "./Link.css";

export const LINK_VARIANTS = ["default", "on-dark"] as const;
export type LinkVariant = (typeof LINK_VARIANTS)[number];

export interface LinkProps extends React.ComponentPropsWithRef<"a"> {
  /** "on-dark" for links set on a dark surface. Defaults to "default". */
  variant?: LinkVariant;
}

/**
 * Text link from the Pretex[t] brand kit. A link that opens a new tab gets
 * rel="noopener noreferrer" unless a rel is given.
 */
export function Link({
  children,
  className,
  rel,
  target,
  variant = "default",
  ...rest
}: LinkProps) {
  const classes = ["link"];
  if (variant !== "default") {
    classes.push(`link--${variant}`);
  }
  if (className) {
    classes.push(className);
  }
  const safeRel =
    rel ?? (target === "_blank" ? "noopener noreferrer" : undefined);
  return (
    <a {...rest} className={classes.join(" ")} rel={safeRel} target={target}>
      {children}
    </a>
  );
}
