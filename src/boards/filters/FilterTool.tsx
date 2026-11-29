import { HugeiconsIcon } from "@hugeicons/react";
import BlendIcon from "@hugeicons-pro/core-stroke-standard/BlendIcon";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import type { BoardItem } from "../../types";
import { currentImageUrl } from "../itemOutput";
import { FilterPanel } from "./FilterPanel";
import { filterOf } from "./filterModel";

/**
 * "Filters" on a placed picture's tool bar: opens the filter panel at the
 * right edge. Shown pressed while the picture has a filter on it.
 */
export function FilterTool({
  above,
  item,
  onPatch,
}: {
  /** The bar sits above the item, so its tooltip opens upward. */
  above: boolean;
  item: BoardItem;
  onPatch?: (patch: Partial<BoardItem>) => void;
}) {
  const [open, setOpen] = useState(false);
  const isPicture = item.kind === "photo" || item.kind === "reference";
  if (!(isPicture && onPatch && currentImageUrl(item))) {
    return null;
  }
  const filtered = filterOf(item.config) !== null;
  return (
    <>
      <Tooltip
        content="Filters: print, screen and film looks"
        side={above ? "top" : "bottom"}
      >
        <Button
          aria-expanded={open}
          aria-label="Filters"
          aria-pressed={filtered}
          onClick={() => setOpen((was) => !was)}
          size="xs"
          variant={filtered ? "selected" : "ghost"}
        >
          <HugeiconsIcon icon={BlendIcon} />
        </Button>
      </Tooltip>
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
