import { GripVertical, X } from "lucide-react";
import { useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { stackHolding, stackOf } from "../../../config/stackLayout";
import type { BoardItem } from "../../types";
import { useDraggablePanel } from "../hooks/useDraggablePanel";
import { StackControls } from "./StackControls";
import { ItemSizeRows } from "./StackSizing";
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
  items,
  onPatchItem,
  onRemove,
}: {
  /** The one selected item: a stack, or an item a stack holds. */
  item: BoardItem | null | undefined;
  items: readonly BoardItem[];
  onPatchItem: (id: string, patch: Partial<BoardItem>) => void;
  /** Takes the auto layout off; the items stay where they are. */
  onRemove?: (stackId: string) => void;
}) {
  const drag = useDraggablePanel("stack-panel:position");
  // Closed for this item only: selecting another opens it again.
  const [closedFor, setClosedFor] = useState<string | null>(null);
  const holderItem = item ? stackHolding(items, item.id) : null;
  const holderConfig = holderItem ? stackOf(holderItem) : null;
  const own = item && isStack(item);
  if (!item || closedFor === item.id || !(own || holderConfig)) {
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
          drag.style ? "stack-panel--placed" : "",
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
          {holderItem && holderConfig ? (
            <ItemSizeRows
              holder={{ config: holderConfig, item: holderItem }}
              item={item}
              onPatchHolder={(patch) => onPatchItem(holderItem.id, patch)}
            />
          ) : null}
          {own ? (
            <StackControls
              item={item}
              onPatch={(patch) => onPatchItem(item.id, patch)}
            />
          ) : null}
          {own && onRemove ? (
            <div className="stack-panel__actions">
              <Button
                onClick={() => onRemove(item.id)}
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

/**
 * The panel where a whole list of items is changed at once (the board, the
 * frame editor): a change to one item is written into the list.
 */
export function StackPanelFor({
  count = 1,
  item,
  items,
  onChange,
  readOnly = false,
}: {
  /** How many items are selected: the panel is for one. */
  count?: number;
  item: BoardItem | null | undefined;
  items: BoardItem[];
  onChange: (next: BoardItem[]) => void;
  readOnly?: boolean;
}) {
  if (readOnly || count !== 1) {
    return null;
  }
  return (
    <StackPanel
      item={item}
      items={items}
      onPatchItem={(id, patch) =>
        onChange(items.map((i) => (i.id === id ? { ...i, ...patch } : i)))
      }
      onRemove={(id) => onChange(items.filter((i) => i.id !== id))}
    />
  );
}
