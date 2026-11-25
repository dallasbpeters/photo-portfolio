import { GripVertical, X } from "lucide-react";
import { useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import type { BoardItem } from "../../types";
import { useDraggablePanel } from "../hooks/useDraggablePanel";
import { StackControls } from "./StackControls";
import { isStack } from "./stackCommands";
import "./StackPanel.css";

/**
 * The auto-layout settings for a selected stack, in a panel of their own that
 * floats over everything and is dragged by its header or any empty spot in it. Where it was left is
 * remembered in this browser. On the board and in the frame editor alike.
 *
 * Put on the page's body rather than inside the item: a board item is scaled
 * with the zoom, and a panel drawn inside it would be scaled too.
 */
export function StackPanel({
  item,
  onPatch,
  onRemove,
}: {
  item: BoardItem | null | undefined;
  onPatch: (patch: Partial<BoardItem>) => void;
  /** Takes the auto layout off; the items stay where they are. */
  onRemove?: () => void;
}) {
  const drag = useDraggablePanel("stack-panel:position");
  // Closed for this stack only: selecting another opens it again.
  const [closedFor, setClosedFor] = useState<string | null>(null);
  if (!(item && isStack(item)) || closedFor === item.id) {
    return null;
  }
  return createPortal(
    <div data-surface="board">
      <aside
        aria-label="Auto layout"
        className={[
          "panel-surface",
          "stack-panel",
          drag.dragging ? "stack-panel--dragging" : "",
        ]
          .filter(Boolean)
          .join(" ")}
        onPointerDown={(e) => e.stopPropagation()}
        style={drag.style}
      >
        <header
          className="panel-header stack-panel__head"
          {...drag.handleProps}
        >
          <span className="panel-header__title">
            <GripVertical aria-hidden size={13} />
            Auto layout
          </span>
          <button
            aria-label="Close"
            className="panel-icon-button"
            onClick={() => setClosedFor(item.id)}
            type="button"
          >
            <X size={14} />
          </button>
        </header>
        {/* Any empty spot in the panel drags it too, not only the header:
            the controls themselves are left alone (useDraggablePanel). */}
        <div className="stack-panel__body" {...drag.handleProps}>
          <StackControls item={item} onPatch={onPatch} />
          {onRemove ? (
            <div className="stack-panel__actions">
              <Button
                onClick={onRemove}
                size="xs"
                title="Take the auto layout off. The items stay where they are."
                type="button"
                variant="ghost"
              >
                Remove auto layout
              </Button>
            </div>
          ) : null}
        </div>
      </aside>
    </div>,
    document.body
  );
}
