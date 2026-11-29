import type { BoardItem } from "../../types";
import { currentImageUrl } from "../itemOutput";
import { defOf } from "./filterLibrary";
import { filterOf } from "./filterModel";
import { flattenFilter } from "./filterRender";

/**
 * Layers with their live filters drawn into their pictures, for a frame
 * drawn to a file (its render on the board, an export): each filtered
 * picture is rendered once and shown in place of its source. The layers
 * themselves are not changed; the stills are object URLs, released by the
 * caller with `release` once it has drawn them.
 */
export const bakeFilters = async (
  layers: BoardItem[]
): Promise<{ layers: BoardItem[]; release: () => void }> => {
  const made: string[] = [];
  const baked = await Promise.all(
    layers.map(async (layer) => {
      const filter = filterOf(layer.config);
      const def = filter ? defOf(filter) : null;
      const url = currentImageUrl(layer);
      if (!(filter && def && url)) {
        return layer;
      }
      try {
        const still = URL.createObjectURL(
          await flattenFilter(def, filter, url)
        );
        made.push(still);
        return {
          ...layer,
          imageUrl: still,
          result: null,
          thumbUrl: still,
        };
      } catch {
        // Drawn without its filter rather than not at all.
        return layer;
      }
    })
  );
  return {
    layers: baked,
    release: () => {
      for (const url of made) {
        URL.revokeObjectURL(url);
      }
    },
  };
};
