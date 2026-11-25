import type { RefObject } from "react";
import { Button } from "@/components/ui/button";
import type { BoardItem } from "../../types";
import { PANEL_GAP } from "../geometry/panelPlacement";
import { useAnchoredPanel } from "../panels/useAnchoredPanel";
import { StackControls } from "./StackControls";
import { isStack } from "./stackCommands";
import "./StackToolBar.css";

/**
 * Over a selected auto-layout stack on the board: its settings, and taking
 * the auto layout off, which leaves its items where they are.
 */
export function StackToolBar({
  anchor,
  chromeScale,
  item,
  onPatch,
  onReplace,
}: {
  anchor: RefObject<HTMLElement | null>;
  chromeScale: { transform: string };
  item: BoardItem;
  onPatch: (patch: Partial<BoardItem>) => void;
  /** The stack swapped for nothing: how the auto layout comes off. */
  onReplace?: (items: BoardItem[]) => void;
}) {
  const { panelRef, placement } = useAnchoredPanel(anchor);
  if (!isStack(item)) {
    return null;
  }
  const above = placement === "above";
  return (
    // Swallows its own presses, or the canvas starts a drag under them.
    <div
      className={`stack-toolbar ${above ? "stack-toolbar--above" : "stack-toolbar--below"}`}
      onPointerDown={(e) => e.stopPropagation()}
      ref={panelRef}
      style={{
        transform: `${chromeScale.transform} translateY(${above ? -PANEL_GAP : PANEL_GAP}px)`,
      }}
    >
      <StackControls item={item} onPatch={onPatch} />
      {onReplace ? (
        <div className="stack-toolbar__actions">
          <Button
            onClick={() => onReplace([])}
            size="sm"
            title="Take the auto layout off. The items stay where they are."
            type="button"
            variant="ghost"
          >
            Remove auto layout
          </Button>
        </div>
      ) : null}
    </div>
  );
}
