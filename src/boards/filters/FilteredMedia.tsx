import { useMemo } from "react";
import type { BoardItem } from "../../types";
import { currentImageUrl } from "../itemOutput";
import { ShaderView } from "../shaders/ShaderView";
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
  return (
    <div className="filtered-media">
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
        <div className="filtered-media__filter" style={{ opacity: mix }}>
          <ShaderView config={config} imageUrl={url} />
        </div>
      ) : null}
    </div>
  );
}
