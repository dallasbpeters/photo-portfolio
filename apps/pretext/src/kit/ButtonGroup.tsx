import type * as React from "react";
import "./ButtonGroup.css";

export const BUTTON_GROUP_VARIANTS = ["article-actions"] as const;
export type ButtonGroupVariant = (typeof BUTTON_GROUP_VARIANTS)[number];

export const BUTTON_GROUP_ITEM_TONES = ["default", "danger"] as const;
export type ButtonGroupItemTone = (typeof BUTTON_GROUP_ITEM_TONES)[number];

export interface ButtonGroupProps
  extends Omit<React.ComponentPropsWithRef<"div">, "role"> {
  children: React.ReactNode;
  /** Hairline between segments, as the kit draws it. Defaults to true. */
  dividers?: boolean;
  /** Accessible name for the group, read by screen readers. */
  label: string;
  /** Look from the brand kit. Only "article-actions" exists. */
  variant?: ButtonGroupVariant;
}

const NEXT_KEYS = new Set(["ArrowRight", "ArrowDown"]);
const PREVIOUS_KEYS = new Set(["ArrowLeft", "ArrowUp"]);

/** Arrow keys, Home and End move focus between the group's enabled buttons. */
function moveFocus(event: React.KeyboardEvent<HTMLDivElement>) {
  const buttons = Array.from(
    event.currentTarget.querySelectorAll<HTMLButtonElement>(
      ".button-group__item:not(:disabled)"
    )
  );
  const current = buttons.indexOf(event.target as HTMLButtonElement);
  if (current === -1 || buttons.length === 0) {
    return;
  }
  let next: number;
  if (NEXT_KEYS.has(event.key)) {
    next = (current + 1) % buttons.length;
  } else if (PREVIOUS_KEYS.has(event.key)) {
    next = (current - 1 + buttons.length) % buttons.length;
  } else if (event.key === "Home") {
    next = 0;
  } else if (event.key === "End") {
    next = buttons.length - 1;
  } else {
    return;
  }
  event.preventDefault();
  buttons[next]?.focus();
}

/**
 * Segmented bar of buttons, from the kit's "Article Actions". It is a
 * toolbar: Tab reaches each button, and the arrow keys, Home and End move
 * between them.
 */
export function ButtonGroup({
  children,
  className,
  dividers = true,
  label,
  onKeyDown,
  variant = "article-actions",
  ...rest
}: ButtonGroupProps) {
  const classes = ["button-group", `button-group--${variant}`];
  if (dividers) {
    classes.push("button-group--dividers");
  }
  if (className) {
    classes.push(className);
  }
  return (
    // biome-ignore lint/a11y/noNoninteractiveElementInteractions: a toolbar handles arrow keys for the buttons inside it (WAI-ARIA toolbar pattern).
    <div
      {...rest}
      aria-label={label}
      className={classes.join(" ")}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (!event.defaultPrevented) {
          moveFocus(event);
        }
      }}
      role="toolbar"
    >
      {children}
    </div>
  );
}

export interface ButtonGroupItemProps
  extends Omit<React.ComponentPropsWithRef<"button">, "children"> {
  children?: React.ReactNode;
  /** Icon before the label. */
  icon?: React.ReactNode;
  /** "danger" is the red first segment in the kit. Defaults to "default". */
  tone?: ButtonGroupItemTone;
}

/** One segment of a ButtonGroup. */
export function ButtonGroupItem({
  children,
  className,
  icon,
  tone = "default",
  type = "button",
  ...rest
}: ButtonGroupItemProps) {
  const classes = ["button-group__item"];
  if (tone !== "default") {
    classes.push(`button-group__item--${tone}`);
  }
  if (className) {
    classes.push(className);
  }
  return (
    <button {...rest} className={classes.join(" ")} type={type}>
      {icon ? <span className="button-group__icon">{icon}</span> : null}
      {children === undefined || children === null ? null : (
        <span>{children}</span>
      )}
    </button>
  );
}

const strokeProps = {
  stroke: "currentColor",
  strokeLinecap: "round",
  strokeLinejoin: "round",
  strokeWidth: "2",
} as const;

/** Circled cross, the kit's "Exclude Results" icon. */
export function ExcludeIcon() {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      height={17}
      viewBox="0 0 24 24"
      width={17}
    >
      <path
        d="M22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22C17.5228 22 22 17.5228 22 12Z"
        {...strokeProps}
      />
      <path d="M14.9994 15L9 9M9.00064 15L15 9" {...strokeProps} />
    </svg>
  );
}

/** Circular arrow, the kit's "Reset" icon. */
export function ResetIcon() {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      height={17}
      viewBox="0 0 24 24"
      width={17}
    >
      <path d="M20.999 3V9L14.999 8" {...strokeProps} />
      <path
        d="M12.0018 21C7.03127 21 3.00183 16.9706 3.00183 12C3.00183 7.02944 7.03127 3 12.0018 3C15.3331 3 18.2416 4.80989 19.7978 7.5"
        {...strokeProps}
      />
    </svg>
  );
}

/** Framed picture, the kit's "Add Linked Figure" icon. */
export function LinkedFigureIcon() {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      height={17}
      viewBox="0 0 24 24"
      width={17}
    >
      <path
        d="M2.5 16.502L7.46967 11.5323C7.80923 11.1927 8.26978 11.002 8.75 11.002C9.23022 11.002 9.69077 11.1927 10.0303 11.5323L14 15.502M15.5 17.002L14 15.502M21.5 16.502L18.5303 13.5323C18.1908 13.1927 17.7302 13.002 17.25 13.002C16.7698 13.002 16.3092 13.1927 15.9697 13.5323L14 15.502"
        {...strokeProps}
      />
      <path
        d="M15.5 8.00195C15.7761 8.00195 16 7.7781 16 7.50195C16 7.22581 15.7761 7.00195 15.5 7.00195M15.5 8.00195C15.2239 8.00195 15 7.7781 15 7.50195C15 7.22581 15.2239 7.00195 15.5 7.00195M15.5 8.00195V7.00195"
        {...strokeProps}
      />
      <path
        d="M21.5 19.502V4.50195C21.5 3.39738 20.6046 2.50195 19.5 2.50195H4.5C3.39543 2.50195 2.5 3.39738 2.5 4.50195V19.502C2.5 20.6065 3.39543 21.502 4.5 21.502H19.5C20.6046 21.502 21.5 20.6065 21.5 19.502Z"
        {...strokeProps}
      />
    </svg>
  );
}
