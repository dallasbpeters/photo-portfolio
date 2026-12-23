import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import type { usePanelWidths } from "./usePanelWidths";

/**
 * Hide or show the panel, in the header where they can be found. The
 * keys (⌘\ and ⇧⌘\) did this already, but only for someone who knew them.
 */
export function PanelToggles({
  panels,
}: {
  panels: ReturnType<typeof usePanelWidths>;
}) {
  const { leftOpen } = panels.panels;
  const LeftIcon = leftOpen ? PanelLeftClose : PanelLeftOpen;
  return (
    <div className="creative__history">
      <button
        aria-label={
          leftOpen ? "Hide the layers panel" : "Show the layers panel"
        }
        aria-pressed={leftOpen}
        className="creative__button creative__button--icon"
        onClick={() => panels.toggle("left")}
        title={`${leftOpen ? "Hide" : "Show"} the layers panel (⌘\\)`}
        type="button"
      >
        <LeftIcon size={15} />
      </button>
    </div>
  );
}
