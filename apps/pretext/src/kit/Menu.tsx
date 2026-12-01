import { Menu as BaseMenu } from "@base-ui/react/menu";
import type { ReactNode } from "react";
import "./Menu.css";

export const MENU_VARIANTS = ["dropdown", "icon"] as const;
export type MenuVariant = (typeof MENU_VARIANTS)[number];

export interface MenuItem {
  disabled?: boolean;
  /** Stable key; defaults to the label when it is a string. */
  id?: string;
  label: ReactNode;
  onSelect?: () => void;
}

export interface MenuProps {
  /** Accessible name for the trigger when the label is not text. */
  "aria-label"?: string;
  /** Trigger content. */
  children?: ReactNode;
  className?: string;
  disabled?: boolean;
  items?: MenuItem[];
  onOpenChange?: (open: boolean) => void;
  variant?: MenuVariant;
}

const defaultItems: MenuItem[] = [
  { label: "Rename" },
  { label: "Duplicate" },
  { label: "Delete" },
];

/** Dropdown menu from the brand kit. Arrow keys move, Enter selects, Escape closes. */
export function Menu({
  "aria-label": ariaLabel,
  children = "Dropdown Menu",
  className,
  disabled,
  items = defaultItems,
  onOpenChange,
  variant = "dropdown",
}: MenuProps) {
  const classes = ["menu", variant === "dropdown" ? "" : `menu--${variant}`];
  if (className) {
    classes.push(className);
  }
  return (
    <BaseMenu.Root
      disabled={disabled}
      onOpenChange={(open) => onOpenChange?.(open)}
    >
      <BaseMenu.Trigger
        aria-label={ariaLabel}
        className={classes.filter(Boolean).join(" ")}
        title={variant === "icon" ? ariaLabel : undefined}
      >
        {children}
        {variant === "icon" ? null : (
          <svg
            aria-hidden="true"
            className="menu__chevron"
            fill="none"
            height={14}
            viewBox="0 0 24 24"
            width={14}
          >
            <path
              d="m6 9 6 6 6-6"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
            />
          </svg>
        )}
      </BaseMenu.Trigger>
      <BaseMenu.Portal>
        <BaseMenu.Positioner
          align="start"
          className="menu__positioner"
          sideOffset={4}
        >
          <BaseMenu.Popup className="menu__popup">
            {items.map((item, index) => (
              <BaseMenu.Item
                className="menu__item"
                disabled={item.disabled}
                key={
                  item.id ??
                  (typeof item.label === "string" ? item.label : String(index))
                }
                onClick={item.onSelect}
              >
                {item.label}
              </BaseMenu.Item>
            ))}
          </BaseMenu.Popup>
        </BaseMenu.Positioner>
      </BaseMenu.Portal>
    </BaseMenu.Root>
  );
}
