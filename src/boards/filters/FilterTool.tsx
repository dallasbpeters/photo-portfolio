import { HugeiconsIcon } from "@hugeicons/react";
import BlendIcon from "@hugeicons-pro/core-stroke-standard/BlendIcon";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { portfolioService } from "../../services/portfolioService";
import type { BoardItem } from "../../types";
import { currentImageUrl } from "../itemOutput";
import { type FilterLayerActions, useFilterLayers } from "./FilterLayerContext";
import { FilterPanel } from "./FilterPanel";
import { filterLayerOf } from "./filterLayers";
import { filterOf, type ItemFilter } from "./filterModel";
import { flattenLayer } from "./flattenLayer";

/**
 * "Filters" on a placed picture's tool bar: opens the filter panel at the
 * right edge. Shown pressed while the picture has a filter.
 *
 * A filter is a layer of its own, laid over the picture and linked to it
 * (filterLayers.ts): on a picture, the panel works on the picture's top
 * layer, and picking a filter where there is none lays one. On a layer, it
 * works on that layer. A picture filtered before layers keeps its own.
 */

interface Target {
  /** What the panel draws and reads its filter from. */
  item: BoardItem;
  onAddLayer?: () => void;
  onFlatten?: () => Promise<void>;
  onPatch: (patch: Partial<BoardItem>) => void;
}

/** A layer and its picture: the layer edited, flattened into the picture. */
const layerTarget = (
  layer: BoardItem,
  picture: BoardItem | undefined,
  layers: FilterLayerActions,
  onPatch: (patch: Partial<BoardItem>) => void
): Target => ({
  item: layer,
  onAddLayer: () => {
    const filter = filterOf(layer.config);
    if (picture && filter) {
      layers.add(picture.id, filter);
    }
  },
  onFlatten: picture
    ? async () => {
        const blob = await flattenLayer(picture, layer);
        const { url } = await portfolioService.uploadImageFile(
          new File([blob], "flattened.png", { type: "image/png" }),
          undefined,
          "boards/uploads"
        );
        layers.patch(picture.id, {
          imageUrl: url,
          kind: "reference",
          photoId: null,
          result: null,
          thumbUrl: url,
        });
        layers.remove(layer.id);
      }
    : undefined,
  onPatch,
});

/** What the panel works on for this item. */
const targetOf = (
  item: BoardItem,
  layers: FilterLayerActions | null,
  onPatch: (patch: Partial<BoardItem>) => void
): Target => {
  const link = filterLayerOf(item.config);
  // No board to lay layers on, or a picture filtered the old way: as it was.
  if (!layers || (filterOf(item.config) && !link)) {
    return { item, onPatch };
  }
  if (link) {
    return layerTarget(item, layers.picture(link.of), layers, onPatch);
  }
  const top = layers.layersOf(item.id).at(-1);
  if (top) {
    return layerTarget(top, item, layers, (patch) =>
      layers.patch(top.id, patch)
    );
  }
  // No layer yet: picking a filter lays the first one.
  return {
    item,
    onPatch: (patch) => {
      const filter = filterOf(patch.config ?? null) as ItemFilter | null;
      if (filter && !layers.add(item.id, filter)) {
        toast.error("Couldn't lay the filter over the picture");
      }
    },
  };
};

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
  const layers = useFilterLayers();
  const isPicture = item.kind === "photo" || item.kind === "reference";
  if (!(isPicture && onPatch && currentImageUrl(item))) {
    return null;
  }
  const target = targetOf(item, layers, onPatch);
  const filtered = filterOf(target.item.config) !== null;
  return (
    <>
      <Tooltip
        content="Filters: print, screen and film looks, as layers over the picture"
        side={above ? "top" : "bottom"}
      >
        <Button
          aria-expanded={open}
          aria-pressed={filtered}
          onClick={() => setOpen((was) => !was)}
          size="xs"
          variant={filtered ? "selected" : "ghost"}
        >
          <HugeiconsIcon icon={BlendIcon} />
          Filters
        </Button>
      </Tooltip>
      {open ? (
        <FilterPanel
          item={target.item}
          onAddLayer={target.onAddLayer}
          onClose={() => setOpen(false)}
          onFlatten={target.onFlatten}
          onPatch={target.onPatch}
        />
      ) : null}
    </>
  );
}
