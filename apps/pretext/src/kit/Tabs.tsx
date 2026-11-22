import { Tabs as BaseTabs } from "@base-ui/react/tabs";
import type { ReactNode } from "react";
import "./Tabs.css";

export const TABS_VARIANTS = ["primary"] as const;
export type TabsVariant = (typeof TABS_VARIANTS)[number];

export interface TabItem {
  disabled?: boolean;
  label: ReactNode;
  /** Rendered in a tab panel when present. */
  panel?: ReactNode;
  value: string;
}

export interface TabsProps {
  "aria-label"?: string;
  className?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Plain strings are shorthand for { value: label, label }. */
  tabs?: Array<string | TabItem>;
  /** Controlled value. */
  value?: string;
  variant?: TabsVariant;
}

const toItem = (tab: string | TabItem): TabItem =>
  typeof tab === "string" ? { label: tab, value: tab } : tab;

/** Tabs from the brand kit. Arrow keys move between tabs. */
export function Tabs({
  "aria-label": ariaLabel = "Tabs",
  className,
  defaultValue,
  onValueChange,
  tabs = ["Overview", "Settings", "Activity"],
  value,
  variant = "primary",
}: TabsProps) {
  const items = tabs.map(toItem);
  const classes = ["tabs", variant === "primary" ? "" : `tabs--${variant}`];
  if (className) {
    classes.push(className);
  }
  return (
    <BaseTabs.Root
      className={classes.filter(Boolean).join(" ")}
      defaultValue={defaultValue ?? items[0]?.value}
      onValueChange={(next) => onValueChange?.(String(next))}
      value={value}
    >
      <BaseTabs.List aria-label={ariaLabel} className="tabs__list">
        {items.map((item) => (
          <BaseTabs.Tab
            className="tabs__tab"
            disabled={item.disabled}
            key={item.value}
            value={item.value}
          >
            {item.label}
          </BaseTabs.Tab>
        ))}
      </BaseTabs.List>
      {items.map((item) =>
        item.panel === undefined ? null : (
          <BaseTabs.Panel
            className="tabs__panel"
            key={item.value}
            value={item.value}
          >
            {item.panel}
          </BaseTabs.Panel>
        )
      )}
    </BaseTabs.Root>
  );
}
