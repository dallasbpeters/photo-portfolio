import { X } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { portfolioService } from "../../services/portfolioService";
import type { BoardItem } from "../../types";
import { currentImageUrl } from "../itemOutput";
import { FilterBrowser } from "./FilterBrowser";
import { FilterControls } from "./FilterControls";
import { defOf } from "./filterLibrary";
import { filterOf, type ItemFilter } from "./filterModel";
import { flattenFilter } from "./filterRender";
import { useMyFilters } from "./myFilters";
import "./FilterPanel.css";

/**
 * The filters for one picture, in a panel fixed to the right edge so it
 * never covers the picture being judged: a grid of every filter drawn on
 * this picture, then the chosen one's controls, and Flatten, which keeps the
 * result as the picture and takes the live filter off.
 */

export function FilterPanel({
  item,
  onAddLayer,
  onClose,
  onFlatten,
  onPatch,
}: {
  item: BoardItem;
  /** Lays another filter over the picture, on top of this one. */
  onAddLayer?: () => void;
  onClose: () => void;
  /** Flattens a filter layer into its picture, in place of the usual. */
  onFlatten?: () => Promise<void>;
  onPatch: (patch: Partial<BoardItem>) => void;
}) {
  const mine = useMyFilters();
  const [busy, setBusy] = useState(false);
  const [naming, setNaming] = useState<string | null>(null);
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
    if (onFlatten) {
      try {
        await onFlatten();
        toast.success(`${def.name} flattened into the picture`);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Couldn't flatten it");
      } finally {
        setBusy(false);
      }
      return;
    }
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
      <div className="filter-panel__body">
        <FilterBrowser
          aspect={aspect}
          filter={filter}
          mine={mine}
          onPick={setFilter}
          url={url}
        />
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
          {onAddLayer ? (
            <Button
              onClick={onAddLayer}
              size="sm"
              title="Lay another filter over the picture, on top of this one"
              variant="ghost"
            >
              Add layer
            </Button>
          ) : null}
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
