import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { CATEGORIES, FILTERS } from "./filterLibrary";
import type { FilterDef, ItemFilter } from "./filterModel";
import { filterPreview } from "./filterRender";
import type { useMyFilters } from "./myFilters";
import "./FilterPanel.css";

/**
 * Every filter, drawn on one picture, to pick from: a search, the ones
 * saved as yours, then the library in its sections. Used by the panel on a
 * board picture (FilterPanel) and by the Studio's Filter Studio.
 */

/** The long side of a tile's preview, matching `filterPreview`. */
const PREVIEW_SIDE = 160;

/** One filter in the grid, drawn on the picture once it has rendered. */
export function FilterTile({
  aspect,
  def,
  onPick,
  onRemove,
  picked,
  url,
}: {
  aspect: number;
  def: FilterDef;
  onPick: () => void;
  onRemove?: () => void;
  picked: boolean;
  url: string;
}) {
  const [preview, setPreview] = useState<string | null>(null);
  // Drawn only once the tile is scrolled into view: seventy renders at once
  // would keep the first ones waiting for the last.
  const [seen, setSeen] = useState(false);
  const tileRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = tileRef.current;
    if (!el || seen) {
      return;
    }
    const watch = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setSeen(true);
        watch.disconnect();
      }
    });
    watch.observe(el);
    return () => watch.disconnect();
  }, [seen]);
  const previewWidth =
    aspect >= 1 ? PREVIEW_SIDE : Math.round(PREVIEW_SIDE * aspect);
  const previewHeight =
    aspect >= 1 ? Math.round(PREVIEW_SIDE / aspect) : PREVIEW_SIDE;
  useEffect(() => {
    if (!seen) {
      return;
    }
    let alive = true;
    filterPreview(def, url, aspect)
      .then((src) => alive && setPreview(src))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [aspect, def, seen, url]);
  return (
    <div className="filter-tile" ref={tileRef}>
      <button
        aria-pressed={picked}
        className="filter-tile__pick"
        onClick={onPick}
        title={def.blurb}
        type="button"
      >
        <span className="filter-tile__thumb">
          {preview ? (
            <img
              alt=""
              height={previewHeight}
              src={preview}
              width={previewWidth}
            />
          ) : null}
        </span>
        <span className="filter-tile__name">{def.name}</span>
      </button>
      {onRemove ? (
        <button
          aria-label={`Remove ${def.name} from your filters`}
          className="filter-tile__remove"
          onClick={onRemove}
          type="button"
        >
          <X aria-hidden size={12} />
        </button>
      ) : null}
    </div>
  );
}

/** Whether a filter's name or description has the words searched for. */
const matches = (def: FilterDef, query: string): boolean =>
  !query ||
  `${def.name} ${def.blurb}`.toLowerCase().includes(query.toLowerCase());

export function FilterBrowser({
  aspect,
  filter,
  mine,
  onPick,
  url,
}: {
  aspect: number;
  filter: ItemFilter | null;
  mine: ReturnType<typeof useMyFilters>;
  onPick: (next: ItemFilter) => void;
  url: string;
}) {
  const [query, setQuery] = useState("");
  return (
    <>
      <div className="filter-panel__search">
        <Input
          aria-label="Search filters"
          onChange={(event) => setQuery(event.target.value)}
          placeholder={`Search ${FILTERS.length} filters`}
          size="sm"
          tone="board"
          type="search"
          value={query}
        />
      </div>
      {mine.filters.length > 0 ? (
        <>
          <p className="filter-panel__heading">Yours</p>
          <div className="filter-panel__grid">
            {mine.filters.map(({ def: saved, presetId }) => (
              <FilterTile
                aspect={aspect}
                def={saved}
                key={saved.id}
                onPick={() =>
                  onPick({ custom: saved, id: saved.id, values: {} })
                }
                onRemove={() => {
                  mine
                    .remove(presetId)
                    .catch((e: unknown) =>
                      toast.error(
                        e instanceof Error ? e.message : "Couldn't remove it"
                      )
                    );
                }}
                picked={filter?.id === saved.id}
                url={url}
              />
            ))}
          </div>
        </>
      ) : null}
      {CATEGORIES.map((category) => {
        const listed = FILTERS.filter(
          (entry) => entry.category === category && matches(entry, query.trim())
        );
        return listed.length > 0 ? (
          <section key={category}>
            <p className="filter-panel__heading">{category}</p>
            <div className="filter-panel__grid">
              {listed.map((entry) => (
                <FilterTile
                  aspect={aspect}
                  def={entry}
                  key={entry.id}
                  onPick={() =>
                    onPick({ id: entry.id, mix: filter?.mix, values: {} })
                  }
                  picked={filter?.id === entry.id}
                  url={url}
                />
              ))}
            </div>
          </section>
        ) : null;
      })}
    </>
  );
}
