import Cancel01Icon from "@hugeicons-pro/core-stroke-sharp/Cancel01Icon";
import type { ReactNode } from "react";
import { AppIcon } from "./AppIcon";
import "./SelectionBar.css";

/**
 * The bar that rises while something is selected: how many, what can be
 * done to all of them at once, and a way out. Selections can span sections,
 * so the actions belong here rather than on any one of them.
 */
export function SelectionBar({
  children,
  count,
  noun,
  onClear,
}: {
  /** The actions, as buttons; they apply to everything selected. */
  children: ReactNode;
  count: number;
  /** What's selected, singular: "file", "finding". */
  noun: string;
  onClear: () => void;
}) {
  if (count === 0) {
    return null;
  }
  return (
    <section aria-label="Selection actions" className="selection-bar">
      <span aria-live="polite" className="selection-bar__count">
        {count} {count === 1 ? noun : `${noun}s`} selected
      </span>
      <span className="selection-bar__actions">{children}</span>
      <button
        aria-label="Clear the selection"
        className="selection-bar__clear"
        onClick={onClear}
        title="Clear the selection (Esc)"
        type="button"
      >
        <AppIcon icon={Cancel01Icon} />
      </button>
    </section>
  );
}
