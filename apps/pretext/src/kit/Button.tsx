import type * as React from "react";
import "./Button.css";

export const BUTTON_VARIANTS = [
  "primary",
  "ghost",
  "ghost-danger",
  "ghost-positive",
  "ghost-dark",
  "secondary",
  "no-border",
  "no-border-danger",
  "danger",
  "no-border-text",
  "positive",
] as const;

export type ButtonVariant = (typeof BUTTON_VARIANTS)[number];

export interface ButtonProps
  extends Omit<React.ComponentPropsWithRef<"button">, "children"> {
  children?: React.ReactNode;
  /**
   * Icon before the label. The "positive" variant shows the kit's check badge
   * unless this is set; pass null to show no icon.
   */
  leadingIcon?: React.ReactNode;
  /** Icon after the label. */
  trailingIcon?: React.ReactNode;
  /** Look from the brand kit. Defaults to "primary". */
  variant?: ButtonVariant;
}

/** Check badge drawn on the kit's Positive button. */
export function CheckBadgeIcon() {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      height={17}
      viewBox="0 0 24 24"
      width={17}
    >
      <path
        d="M15.3797 3.84069L14.1481 2.79115C12.9103 1.73628 11.0897 1.73628 9.85189 2.79115L8.62031 3.84069L7.00731 3.96941C5.38613 4.09878 4.09878 5.38613 3.96941 7.00731L3.84069 8.62031L2.79115 9.85189C1.73628 11.0897 1.73628 12.9103 2.79115 14.1481L3.84069 15.3797L3.96941 16.9927C4.09878 18.6139 5.38613 19.9012 7.00731 20.0306L8.62031 20.1593L9.85188 21.2089C11.0897 22.2637 12.9103 22.2637 14.1481 21.2089L15.3797 20.1593L16.9927 20.0306C18.6139 19.9012 19.9012 18.6139 20.0306 16.9927L20.1593 15.3797L21.2089 14.1481C22.2637 12.9103 22.2637 11.0897 21.2089 9.85188L20.1593 8.62031L20.0306 7.00731C19.9012 5.38613 18.6139 4.09878 16.9927 3.96941L15.3797 3.84069Z"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="2"
      />
      <path
        d="M9 12L11 14L15 10"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      />
    </svg>
  );
}

function buttonClassName(
  variant: ButtonVariant,
  disabled: boolean | undefined,
  className: string | undefined
): string {
  const classes = ["button"];
  if (variant !== "primary") {
    classes.push(`button--${variant}`);
  }
  if (disabled && !variant.startsWith("no-border")) {
    classes.push("button--disabled");
  }
  if (className) {
    classes.push(className);
  }
  return classes.join(" ");
}

/** Button from the Pretex[t] brand kit, in every kit variant. */
export function Button({
  children,
  className,
  disabled,
  leadingIcon,
  trailingIcon,
  type = "button",
  variant = "primary",
  ...rest
}: ButtonProps) {
  const lead =
    leadingIcon === undefined && variant === "positive" ? (
      <CheckBadgeIcon />
    ) : (
      leadingIcon
    );

  // An icon-only button shows its name on hover, not only to screen readers.
  const iconOnly = children === undefined || children === null;
  const title = rest.title ?? (iconOnly ? rest["aria-label"] : undefined);
  return (
    <button
      {...rest}
      className={buttonClassName(variant, disabled, className)}
      disabled={disabled}
      title={title}
      type={type}
    >
      {lead ? <span className="button__icon">{lead}</span> : null}
      {children === undefined || children === null ? null : (
        <span className="button__label">{children}</span>
      )}
      {trailingIcon ? (
        <span className="button__icon">{trailingIcon}</span>
      ) : null}
    </button>
  );
}
