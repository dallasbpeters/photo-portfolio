import { HugeiconsIcon } from "@hugeicons/react";
import BlendIcon from "@hugeicons-pro/core-stroke-standard/BlendIcon";
import { useState } from "react";
import type { BoardItem } from "../../types";
import { FilterPanel } from "./FilterPanel";
import { filterOf } from "./filterModel";

/**
 * "Filters" on a picture layer's bar in the frame editor: the same panel as
 * on the board, at the right edge, for the layer.
 */
export function LayerFilterTool({
  item,
  onPatch,
}: {
  item: BoardItem;
  onPatch: (patch: Partial<BoardItem>) => void;
}) {
  const [open, setOpen] = useState(false);
  const filtered = filterOf(item.config) !== null;
  return (
    <>
      <button
        aria-expanded={open}
        aria-pressed={filtered}
        className="creative__icon creative__icon--label"
        onClick={() => setOpen((was) => !was)}
        title="Filters: print, screen and film looks"
        type="button"
      >
        <HugeiconsIcon icon={BlendIcon} size={15} />
        Filters
      </button>
      {open ? (
        <FilterPanel
          item={item}
          onClose={() => setOpen(false)}
          onPatch={onPatch}
        />
      ) : null}
    </>
  );
}
