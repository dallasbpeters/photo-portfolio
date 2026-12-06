import {
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
} from "lucide-react";
import type { usePanelWidths } from "./usePanelWidths";

/**
 * Hide or show each side panel, in the header where they can be found. The
 * keys (⌘\ and ⇧⌘\) did this already, but only for someone who knew them.
 */
export function PanelToggles({
  panels,
}: {
  panels: ReturnType<typeof usePanelWidths>;
}) {
  const { leftOpen, rightOpen } = panels.panels;
  const LeftIcon = leftOpen ? PanelLeftClose : PanelLeftOpen;
  const RightIcon = rightOpen ? PanelRightClose : PanelRightOpen;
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
      <button
        aria-label={rightOpen ? "Hide the brand panel" : "Show the brand panel"}
        aria-pressed={rightOpen}
        className="creative__button creative__button--icon"
        onClick={() => panels.toggle("right")}
        title={`${rightOpen ? "Hide" : "Show"} the brand panel (⇧⌘\\)`}
        type="button"
      >
        <RightIcon size={15} />
      </button>
    </div>
  );
}
