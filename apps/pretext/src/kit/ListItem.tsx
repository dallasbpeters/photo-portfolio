import type { ReactNode } from "react";
import "./ListItem.css";

export const LIST_ITEM_VARIANTS = ["default"] as const;
export type ListItemVariant = (typeof LIST_ITEM_VARIANTS)[number];

export interface ListItemProps {
  /** Supporting text under the label. */
  children?: ReactNode;
  className?: string;
  /** Marks the item that is open now (aria-current). */
  current?: boolean;
  /** Render the closing rule after the item. */
  divider?: boolean;
  /** Replaces the default table icon; pass null for none. */
  icon?: ReactNode;
  label: ReactNode;
  /** When set, the label is a button that calls this. */
  onSelect?: () => void;
  variant?: ListItemVariant;
}

function TableIcon() {
  return (
    <svg
      aria-hidden="true"
      className="list-item__icon"
      fill="none"
      viewBox="0 0 24 24"
    >
      <path
        d="M5.5 21.5H18.5C20.1569 21.5 21.5 20.1569 21.5 18.5V5.5C21.5 3.84315 20.1569 2.5 18.5 2.5H5.5C3.84315 2.5 2.5 3.84315 2.5 5.5V18.5C2.5 20.1569 3.84315 21.5 5.5 21.5Z"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="2"
      />
      <path d="M2.5 9H21.5" stroke="currentColor" strokeWidth="2" />
      <path d="M16 21.5V2.5" stroke="currentColor" strokeWidth="2" />
      <path d="M8 21.5V2.5" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

/** List item from the brand kit: a linked label over a line of text. */
export function ListItem({
  children,
  className,
  current = false,
  divider = true,
  icon = <TableIcon />,
  label,
  onSelect,
  variant = "default",
}: ListItemProps) {
  const classes = [
    "list-item",
    variant === "default" ? "" : `list-item--${variant}`,
  ];
  if (className) {
    classes.push(className);
  }
  const labelContent = (
    <>
      {icon}
      <span>{label}</span>
    </>
  );
  return (
    <div className={classes.filter(Boolean).join(" ")}>
      {onSelect ? (
        <button
          aria-current={current ? "true" : undefined}
          className="list-item__label"
          onClick={onSelect}
          type="button"
        >
          {labelContent}
        </button>
      ) : (
        <span className="list-item__label">{labelContent}</span>
      )}
      {children ? <p className="list-item__text">{children}</p> : null}
      {divider ? <hr className="list-item__divider" /> : null}
    </div>
  );
}
