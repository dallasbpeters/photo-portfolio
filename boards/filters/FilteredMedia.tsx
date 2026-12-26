import { useMemo } from "react";
import type { BoardItem } from "../../types";
import { currentImageUrl } from "../itemOutput";
import { ShaderView } from "../shaders/ShaderView";
import { filterLayerOf } from "./filterLayers";
import { defOf } from "./filterLibrary";
import { filterStack, type ItemFilter } from "./filterModel";
import "./FilteredMedia.css";

/**
 * A picture with its filter, drawn live: the picture, and over it the
 * filter's stack drawn from the same picture, as strong as its mix. Nothing
 * is written: taking the filter off shows the picture as it was.
 */
export function FilteredMedia({
  filter,
  item,
}: {
  filter: ItemFilter;
  item: BoardItem;
}) {
  const url = currentImageUrl(item);
  const def = defOf(filter);
  // Rebuilt only when the filter itself changes, not on every redraw of
  // the item (filterOf hands back a new object each time).
  const key = JSON.stringify(filter);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` stands for `filter` and `def`
  const config = useMemo(() => (def ? filterStack(def, filter) : null), [key]);
  if (!url) {
    return null;
  }
  const mix = filter.mix ?? 1;
  // A filter layer cut smaller than its picture shows only its part of it:
  // the picture is placed where it sits, and the layer's box cuts it.
  const link = filterLayerOf(item.config);
  const place = link
    ? {
        height: link.box.h,
        left: link.box.x,
        position: "absolute" as const,
        top: link.box.y,
        width: link.box.w,
      }
    : undefined;
  return (
    <div className="filtered-media">
      <div className="filtered-media__place" style={place}>
        {mix < 1 || !config ? (
          <img
            alt=""
            className="filtered-media__source"
            decoding="async"
            draggable={false}
            height={item.height}
            src={url}
            width={item.width}
          />
        ) : null}
        {config ? (
          <div
            className="filtered-media__filter"
            // Cut to the picture's own clear parts: the shader draws every
            // pixel solid, so a clear background would show as black.
            style={{ maskImage: `url("${url}")`, opacity: mix }}
          >
            <ShaderView config={config} imageUrl={url} />
          </div>
        ) : null}
      </div>
    </div>
  );
}
