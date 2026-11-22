import { type ComponentPropsWithoutRef, type ReactNode, useState } from "react";
import "./Tag.css";

/** Every tag variant, in the order the brand-kit doc lists them. */
export const TAG_VARIANTS = [
  "needs-full-text",
  "ready-to-review",
  "not-reviewed",
  "reviewed",
  "shortlisted",
  "excluded",
  "needs-attention",
  "mark-reviewed",
] as const;
export type TagVariant = (typeof TAG_VARIANTS)[number];

const LABELS: Record<TagVariant, string> = {
  excluded: "Excluded",
  "mark-reviewed": "Mark Reviewed",
  "needs-attention": "Needs attention",
  "needs-full-text": "Needs full text",
  "not-reviewed": "Not Reviewed",
  "ready-to-review": "Ready to review",
  reviewed: "Reviewed",
  shortlisted: "Shortlisted",
};

/** The default text each variant carries, as the doc writes it. */
export function tagLabel(variant: TagVariant): string {
  return LABELS[variant];
}

const STROKE = {
  stroke: "currentColor",
  strokeLinecap: "round",
  strokeLinejoin: "round",
  strokeWidth: 2,
} as const;

const FILLED_CIRCLE =
  "M1.25 12C1.25 6.06294 6.06294 1.25 12 1.25C17.9371 1.25 22.75 6.06294 22.75 12C22.75 17.9371 17.9371 22.75 12 22.75C6.06294 22.75 1.25 17.9371 1.25 12Z";

/** Icon artwork copied from each variant's section of the doc. */
const ICONS: Record<TagVariant, ReactNode> = {
  excluded: (
    <>
      <path
        d="M22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22C17.5228 22 22 17.5228 22 12Z"
        {...STROKE}
      />
      <path d="M14.9994 15L9 9M9.00064 15L15 9" {...STROKE} />
    </>
  ),
  "mark-reviewed": (
    <path
      clipRule="evenodd"
      d={FILLED_CIRCLE}
      fill="currentColor"
      fillRule="evenodd"
    />
  ),
  "needs-attention": (
    <>
      <circle cx="12" cy="12" r="10" {...STROKE} />
      <path d="M12 8V12" {...STROKE} />
      <path
        d="M12.125 15.75H12M12.25 15.75C12.25 15.8881 12.1381 16 12 16C11.8619 16 11.75 15.8881 11.75 15.75C11.75 15.6119 11.8619 15.5 12 15.5C12.1381 15.5 12.25 15.6119 12.25 15.75Z"
        {...STROKE}
      />
    </>
  ),
  "needs-full-text": (
    <circle
      cx="12"
      cy="12"
      r="10"
      stroke="currentColor"
      strokeLinejoin="round"
      strokeWidth="2"
    />
  ),
  "not-reviewed": (
    <>
      <path
        d="M12 22C17.5228 22 22 17.5228 22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22Z"
        stroke="currentColor"
        strokeWidth="2"
      />
      <path d="M12 8V12L14 14" {...STROKE} />
    </>
  ),
  "ready-to-review": (
    <path
      d="M14 2.20004C13.3538 2.06886 12.6849 2 12 2C11.3151 2 10.6462 2.06886 10 2.20004M21.8 10C21.9311 10.6462 22 11.3151 22 12C22 12.6849 21.9311 13.3538 21.8 14M14 21.8C13.3538 21.9311 12.6849 22 12 22C11.3151 22 10.6462 21.9311 10 21.8M2.20004 14C2.06886 13.3538 2 12.6849 2 12C2 11.3151 2.06886 10.6462 2.20004 10M17.5 3.64702C18.6332 4.39469 19.6053 5.36678 20.353 6.5M20.353 17.5C19.6053 18.6332 18.6332 19.6053 17.5 20.353M6.5 20.353C5.36678 19.6053 4.39469 18.6332 3.64702 17.5M3.64702 6.5C4.39469 5.36678 5.36678 4.39469 6.5 3.64702"
      {...STROKE}
    />
  ),
  reviewed: (
    <>
      <path d="M22 8C22 8 17.5228 3 12 3C6.47715 3 2 8 2 8" {...STROKE} />
      <path
        d="M12 7C7.08671 7 3.43133 11.7818 2 14C3.43133 16.2182 7.08671 21 12 21C16.9133 21 20.5687 16.2182 22 14C20.5687 11.7818 16.9133 7 12 7Z"
        {...STROKE}
      />
      <path
        d="M15 14C15 12.3431 13.6569 11 12 11C10.3431 11 9 12.3431 9 14C9 15.6569 10.3431 17 12 17C13.6569 17 15 15.6569 15 14Z"
        {...STROKE}
      />
    </>
  ),
  shortlisted: (
    <>
      <path
        d="M11.3598 2.53349L9 4.5L5.5 4.5C4.94772 4.5 4.5 4.94772 4.5 5.5L4.5 9L2.53349 11.3598C2.22445 11.7307 2.22445 12.2693 2.53349 12.6402L4.5 15L4.5 18.5C4.5 19.0523 4.94772 19.5 5.5 19.5L9 19.5L11.3598 21.4665C11.7307 21.7756 12.2693 21.7756 12.6402 21.4665L15 19.5H18.5C19.0523 19.5 19.5 19.0523 19.5 18.5L19.5 15L21.4665 12.6402C21.7756 12.2693 21.7756 11.7307 21.4665 11.3598L19.5 9L19.5 5.5C19.5 4.94772 19.0523 4.5 18.5 4.5L15 4.5L12.6402 2.53349C12.2693 2.22445 11.7307 2.22445 11.3598 2.53349Z"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="2"
      />
      <path d="M9 13L11 15L15.5 9.5" {...STROKE} />
    </>
  ),
};

/** Unpressed "Mark Reviewed": the hollow circle of "Needs full text". */
const UNMARKED_ICON = ICONS["needs-full-text"];

function TagIcon({ children }: { children: ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      className="tag__icon"
      fill="none"
      focusable="false"
      viewBox="0 0 24 24"
    >
      {children}
    </svg>
  );
}

function classes(...names: (string | false | undefined)[]): string {
  return names.filter(Boolean).join(" ");
}

export interface TagProps
  extends Omit<ComponentPropsWithoutRef<"span">, "children"> {
  children?: ReactNode;
  /** Replace the variant's icon; `null` drops it. */
  icon?: ReactNode | null;
  variant: TagVariant;
}

/** Review-status tag from the brand kit: icon and text, no frame. */
export function Tag({ variant, children, className, icon, ...rest }: TagProps) {
  const art = icon === undefined ? ICONS[variant] : icon;
  return (
    <span {...rest} className={classes("tag", `tag--${variant}`, className)}>
      {art === null ? null : <TagIcon>{art}</TagIcon>}
      <span>{children ?? LABELS[variant]}</span>
    </span>
  );
}

export interface TagToggleProps
  extends Omit<
    ComponentPropsWithoutRef<"button">,
    "children" | "onChange" | "type"
  > {
  children?: ReactNode;
  /** Uncontrolled starting state. */
  defaultPressed?: boolean;
  onPressedChange?: (pressed: boolean) => void;
  /** Controlled state. */
  pressed?: boolean;
}

/**
 * "Mark Reviewed" as a real toggle button (aria-pressed). Pressed shows the
 * doc's filled green dot; unpressed shows the hollow "Needs full text" circle
 * in the "Not Reviewed" grey.
 */
export function TagToggle({
  children,
  className,
  defaultPressed = false,
  disabled,
  onClick,
  onPressedChange,
  pressed,
  ...rest
}: TagToggleProps) {
  const [own, setOwn] = useState(defaultPressed);
  const isPressed = pressed ?? own;
  const art: ReactNode = isPressed ? ICONS["mark-reviewed"] : UNMARKED_ICON;
  return (
    <button
      {...rest}
      aria-pressed={isPressed}
      className={classes(
        "tag",
        "tag--mark-reviewed",
        "tag--toggle",
        !isPressed && "tag--unpressed",
        className
      )}
      disabled={disabled}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented) {
          return;
        }
        setOwn(!isPressed);
        onPressedChange?.(!isPressed);
      }}
      type="button"
    >
      <TagIcon>{art}</TagIcon>
      <span>{children ?? LABELS["mark-reviewed"]}</span>
    </button>
  );
}
