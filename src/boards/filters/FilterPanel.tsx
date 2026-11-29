import { X } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { portfolioService } from "../../services/portfolioService";
import type { BoardItem } from "../../types";
import { currentImageUrl } from "../itemOutput";
import { FilterControls } from "./FilterControls";
import { CATEGORIES, defOf, FILTERS } from "./filterLibrary";
import { type FilterDef, filterOf, type ItemFilter } from "./filterModel";
import { filterPreview, flattenFilter } from "./filterRender";
import { useMyFilters } from "./myFilters";
import "./FilterPanel.css";

/**
 * The filters for one picture, in a panel fixed to the right edge so it
 * never covers the picture being judged: a grid of every filter drawn on
 * this picture, then the chosen one's controls, and Flatten, which keeps the
 * result as the picture and takes the live filter off.
 */

/** The long side of a tile's preview, matching `filterPreview`. */
const PREVIEW_SIDE = 160;

/** One filter in the grid, drawn on the picture once it has rendered. */
function FilterTile({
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

export function FilterPanel({
  item,
  onClose,
  onPatch,
}: {
  item: BoardItem;
  onClose: () => void;
  onPatch: (patch: Partial<BoardItem>) => void;
}) {
  const mine = useMyFilters();
  const [busy, setBusy] = useState(false);
  const [naming, setNaming] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const isNaming = naming !== null;
  const nameField = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (isNaming) {
      nameField.current?.select();
    }
  }, [isNaming]);
  const url = currentImageUrl(item);
  const filter = filterOf(item.config);
  const def = filter ? defOf(filter) : null;
  const aspect = item.width / Math.max(1, item.height);

  const setFilter = (next: ItemFilter | null) => {
    const { filter: _old, ...rest } = item.config ?? {};
    onPatch({ config: next ? { ...rest, filter: next } : rest });
  };

  const flatten = async () => {
    if (!(url && filter && def)) {
      return;
    }
    setBusy(true);
    try {
      const blob = await flattenFilter(def, filter, url);
      const file = new File([blob], `${def.name}.png`, { type: "image/png" });
      const { url: kept } = await portfolioService.uploadImageFile(
        file,
        undefined,
        "boards/uploads"
      );
      const { filter: _old, ...rest } = item.config ?? {};
      // The result is a picture of its own now, whatever it was before.
      onPatch({
        config: rest,
        imageUrl: kept,
        kind: "reference",
        photoId: null,
        result: null,
        thumbUrl: kept,
      });
      toast.success(`${def.name} flattened into the picture`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't flatten it");
    } finally {
      setBusy(false);
    }
  };

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = naming?.trim();
    setNaming(null);
    if (!(filter && def && name)) {
      return;
    }
    try {
      const saved = await mine.save(def, filter, name);
      if (saved) {
        setFilter({ custom: saved, id: saved.id, mix: filter.mix, values: {} });
      }
      toast.success(`${name} saved to your filters`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save it");
    }
  };

  if (!url) {
    return null;
  }

  return createPortal(
    // Drawn in the item's tool bar's tree, so React would hand a press in
    // here on to the item and start a drag: it stops at the panel.
    // biome-ignore lint/a11y/noNoninteractiveElementInteractions: only stops events reaching the board item
    <aside
      aria-label="Filters"
      className="filter-panel"
      data-surface="board"
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
    >
      <header className="filter-panel__head">
        <strong>Filters</strong>
        <button
          aria-label="Close filters"
          className="filter-panel__close"
          onClick={onClose}
          type="button"
        >
          <X aria-hidden size={15} />
        </button>
      </header>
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
      <div className="filter-panel__body">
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
                    setFilter({ custom: saved, id: saved.id, values: {} })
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
            (entry) =>
              entry.category === category && matches(entry, query.trim())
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
                      setFilter({ id: entry.id, mix: filter?.mix, values: {} })
                    }
                    picked={filter?.id === entry.id}
                    url={url}
                  />
                ))}
              </div>
            </section>
          ) : null;
        })}
        {filter && def ? (
          <>
            <p className="filter-panel__title">{def.name}</p>
            <FilterControls def={def} filter={filter} onChange={setFilter} />
          </>
        ) : null}
      </div>
      {filter && def && isNaming ? (
        <form
          className="filter-panel__actions"
          onSubmit={(event) => void save(event)}
        >
          <Input
            aria-label="Name this filter"
            onChange={(event) => setNaming(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                setNaming(null);
              }
            }}
            ref={nameField}
            size="sm"
            tone="board"
            value={naming}
          />
          <Button onClick={() => setNaming(null)} size="sm" variant="ghost">
            Cancel
          </Button>
          <Button size="sm" type="submit">
            Save
          </Button>
        </form>
      ) : null}
      {filter && def && !isNaming ? (
        <footer className="filter-panel__actions">
          <Button onClick={() => setFilter(null)} size="sm" variant="ghost">
            Remove
          </Button>
          <Button
            onClick={() => setNaming(`My ${def.name}`)}
            size="sm"
            variant="ghost"
          >
            Save as mine
          </Button>
          <Button disabled={busy} onClick={() => void flatten()} size="sm">
            {busy ? "Flattening…" : "Flatten"}
          </Button>
        </footer>
      ) : null}
    </aside>,
    document.body
  );
}
