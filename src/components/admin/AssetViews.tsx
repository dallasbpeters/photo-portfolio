import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  type AssetFilters,
  EMPTY_FILTERS,
  isFiltered,
  MAX_VIEW_NAME,
  type SavedView,
  sameFilters,
} from "../../../config/assetLibrary";
import { assetLibraryApi } from "../../services/assetLibraryApi";

/**
 * Saved views: pick one to apply its filters, name the current filters to
 * keep them, or delete the one in use. Shared by every admin.
 */
export function AssetViews({
  filters,
  onApply,
  onViews,
  views,
}: {
  filters: AssetFilters;
  onApply: (filters: AssetFilters) => void;
  onViews: (update: (views: SavedView[]) => SavedView[]) => void;
  views: SavedView[];
}) {
  // The name of a view being saved; null when not naming one.
  const [name, setName] = useState<string | null>(null);
  const active = views.find((view) => sameFilters(view.filters, filters));

  const save = async () => {
    const typed = (name ?? "").trim();
    setName(null);
    if (!typed) {
      return;
    }
    try {
      const view = await assetLibraryApi.saveView(typed, filters);
      onViews((current) =>
        [...current, view].sort((a, b) => a.name.localeCompare(b.name))
      );
      toast.success(`Saved “${view.name}”`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save");
    }
  };

  const remove = async (view: SavedView) => {
    try {
      await assetLibraryApi.deleteView(view.id);
      onViews((current) => current.filter((v) => v.id !== view.id));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete");
    }
  };

  let control = (
    <Button
      disabled={!isFiltered(filters)}
      onClick={() => setName("")}
      size="sm"
      variant="outline"
    >
      Save view
    </Button>
  );
  if (active) {
    control = (
      <Button
        onClick={() => remove(active)}
        size="sm"
        tone="danger"
        variant="ghost"
      >
        Delete view
      </Button>
    );
  } else if (name !== null) {
    control = (
      <input
        aria-label="Name this view"
        autoFocus
        className="admin-field asset-library__select"
        maxLength={MAX_VIEW_NAME}
        onBlur={save}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.currentTarget.blur();
          }
          if (e.key === "Escape") {
            setName(null);
          }
        }}
        placeholder="Name this view"
        value={name}
      />
    );
  }

  return (
    <div className="asset-library__views">
      <select
        aria-label="Saved views"
        className="admin-field asset-library__select"
        onChange={(e) => {
          const view = views.find((v) => v.id === e.target.value);
          onApply(view ? view.filters : EMPTY_FILTERS);
        }}
        value={active?.id ?? ""}
      >
        <option value="">
          {isFiltered(filters) ? "Unsaved view" : "All assets"}
        </option>
        {views.map((view) => (
          <option key={view.id} value={view.id}>
            {view.name}
          </option>
        ))}
      </select>
      {control}
    </div>
  );
}
