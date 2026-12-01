import { useLayoutEffect, useRef, useState } from "react";
import { Menu } from "../kit/Menu";
import { Tabs } from "../kit/Tabs";
import "./CategoryTabs.css";

interface Tab {
  label: string;
  value: string;
}

/** A tab's width, near enough: its label plus the tab's padding. */
const estimate = (label: string) => label.length * 8 + 36;
const MORE_WIDTH = 120;

/** How many tabs fit, keeping room for More when some won't. */
function fitting(tabs: Tab[], width: number) {
  const total = tabs.reduce((sum, t) => sum + estimate(t.label), 0);
  if (total <= width) {
    return tabs.length;
  }
  let used = MORE_WIDTH;
  let count = 0;
  for (const tab of tabs) {
    used += estimate(tab.label);
    if (used > width) {
      break;
    }
    count += 1;
  }
  return Math.max(count, 1);
}

/**
 * Category tabs that never cut a label off: what doesn't fit on the row
 * goes into a More menu. The chosen category always stays on the row.
 */
export function CategoryTabs({
  "aria-label": label,
  onValueChange,
  tabs,
  value,
}: {
  "aria-label": string;
  onValueChange: (value: string) => void;
  tabs: Tab[];
  value: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(Number.POSITIVE_INFINITY);
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) {
      return;
    }
    const observer = new ResizeObserver(([entry]) =>
      setWidth(entry.contentRect.width)
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const count = fitting(tabs, width);
  let shown = tabs.slice(0, count);
  const current = tabs.find((t) => t.value === value);
  if (current && !shown.includes(current)) {
    shown = [...shown.slice(0, -1), current];
  }
  const more = tabs.filter((t) => !shown.includes(t));
  return (
    <div className="category-tabs" ref={root}>
      <Tabs
        aria-label={label}
        className="study__groups"
        onValueChange={onValueChange}
        tabs={shown}
        value={value}
      />
      {more.length ? (
        <Menu
          aria-label={`${more.length} more categories`}
          className="category-tabs__more"
          items={more.map((t) => ({
            id: t.value,
            label: t.label,
            onSelect: () => onValueChange(t.value),
          }))}
        >
          More ({more.length})
        </Menu>
      ) : null}
    </div>
  );
}
