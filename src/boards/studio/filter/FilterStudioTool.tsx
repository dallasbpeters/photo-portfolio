import { ImageIcon } from "lucide-react";
import { type FormEvent, useMemo, useState } from "react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { FilterBrowser } from "../../filters/FilterBrowser";
import { FilterControls } from "../../filters/FilterControls";
import { defOf } from "../../filters/filterLibrary";
import {
  filterOf,
  filterStack,
  type ItemFilter,
} from "../../filters/filterModel";
import { flattenFilter } from "../../filters/filterRender";
import { useMyFilters } from "../../filters/myFilters";
import { ShaderView } from "../../shaders/ShaderView";
import { ImagePick } from "../ImagePick";
import type { StudioEditing } from "../ImageToolView";
import type { StudioFrame } from "../StudioPanel";
import type { StudioRecipe } from "../types";
import { useNaturalSize } from "./useNaturalSize";
import "./FilterStudioTool.css";

/**
 * Filters in the Studio: any picture (on the board, in a collection, an
 * upload) through any filter, its controls set, saved as yours, and the
 * result added to the board or the frame as a picture. No frame and no
 * board picture needed. The picture it lands as keeps the filter, so "Edit
 * in Studio" opens it as it was.
 */

export const FILTER_TOOL_ID = "filters";

const FALLBACK = { h: 1200, w: 1200 };

/** The filter a Studio filter picture was made with. */
const filterOfRecipe = (
  recipe: StudioRecipe | null | undefined
): ItemFilter | null => {
  const raw = recipe?.values.filter;
  if (typeof raw !== "string") {
    return null;
  }
  try {
    return filterOf({ filter: JSON.parse(raw) as unknown });
  } catch {
    return null;
  }
};

const labelOf = (busy: boolean, replacing: boolean, inFrame: boolean) => {
  if (busy) {
    return "Drawing…";
  }
  if (replacing) {
    return "Update the picture";
  }
  return inFrame ? "Add to frame" : "Add to the board";
};

/** The picture with the filter on it, live, as strong as its mix. */
function FilterPreview({
  filter,
  size,
  source,
}: {
  filter: ItemFilter | null;
  size: { h: number; w: number };
  source: string | null;
}) {
  const def = filter ? defOf(filter) : null;
  const key = JSON.stringify(filter);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` stands for `filter` and `def`
  const stack = useMemo(
    () => (def && filter ? filterStack(def, filter) : null),
    [key]
  );
  const mix = filter?.mix ?? 1;
  return (
    <div
      className="studio__preview filter-studio__preview"
      style={{ aspectRatio: `${size.w} / ${size.h}` }}
    >
      {source && (mix < 1 || !stack) ? (
        <img
          alt=""
          className="filter-studio__source"
          height={size.h}
          src={source}
          width={size.w}
        />
      ) : null}
      {source && stack ? (
        <div className="filter-studio__over" style={{ opacity: mix }}>
          <ShaderView config={stack} imageUrl={source} />
        </div>
      ) : null}
      {source ? null : (
        <span className="filter-studio__empty">Pick a picture below</span>
      )}
    </div>
  );
}

/** Naming the filter, to save it as yours. */
function NameForm({
  onCancel,
  onChange,
  onSave,
  value,
}: {
  onCancel: () => void;
  onChange: (value: string) => void;
  onSave: (event: FormEvent<HTMLFormElement>) => void;
  value: string;
}) {
  return (
    <form className="filter-studio__name" onSubmit={onSave}>
      <Input
        aria-label="Name this filter"
        autoFocus
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            onCancel();
          }
        }}
        size="sm"
        tone="board"
        value={value}
      />
      <button className="studio__button" type="submit">
        Save
      </button>
    </form>
  );
}

export function FilterStudioTool({
  editing,
  frame,
  onAdd,
  selectedImage,
}: {
  editing?: StudioEditing;
  frame?: StudioFrame;
  onAdd: (file: File, recipe?: StudioRecipe) => Promise<void> | void;
  selectedImage?: string | null;
}) {
  const mine = useMyFilters();
  const replacing = editing?.recipe?.tool === FILTER_TOOL_ID;
  const start = replacing ? editing?.recipe : null;
  const [filter, setFilter] = useState<ItemFilter | null>(() =>
    filterOfRecipe(start)
  );
  const [source, setSource] = useState<string | null>(
    start?.image ?? selectedImage ?? null
  );
  // Where the picture lives, when it lasts: kept in the recipe so the
  // picture can be filtered again later from the same source.
  const [lasting, setLasting] = useState<string | null>(
    start?.image ?? selectedImage ?? null
  );
  const [busy, setBusy] = useState(false);
  const [naming, setNaming] = useState<string | null>(null);
  const natural = useNaturalSize(source);
  const size = natural ?? FALLBACK;
  const def = filter ? defOf(filter) : null;

  const run = async (to: (file: File, made: StudioRecipe) => unknown) => {
    if (!(source && filter && def)) {
      return;
    }
    setBusy(true);
    try {
      const blob = await flattenFilter(def, filter, source);
      await to(new File([blob], `${def.name}.png`, { type: "image/png" }), {
        image: lasting,
        size,
        tool: FILTER_TOOL_ID,
        values: { filter: JSON.stringify(filter) },
      });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't draw the filter");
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

  const addLabel = labelOf(busy, replacing, Boolean(frame));
  const ready = Boolean(source && filter && def);

  return (
    <div className="filter-studio">
      <p className="studio__blurb">
        Pick a picture and a filter. Set its controls, save it as yours, then
        add the picture.
      </p>
      <FilterPreview filter={filter} size={size} source={source} />

      <ImagePick
        current={source}
        label="Picture"
        onPick={(url, from) => {
          setSource(url);
          setLasting(from ?? null);
        }}
        selectedImage={selectedImage}
      />

      {filter && def ? (
        <section className="filter-studio__controls">
          <p className="filter-panel__title">{def.name}</p>
          <FilterControls def={def} filter={filter} onChange={setFilter} />
          {naming === null ? null : (
            <NameForm
              onCancel={() => setNaming(null)}
              onChange={setNaming}
              onSave={(event) => void save(event)}
              value={naming}
            />
          )}
        </section>
      ) : null}

      <div className="studio__actions">
        <button
          className="studio__button studio__button--primary"
          disabled={busy || !ready}
          onClick={() =>
            void run(replacing && editing ? editing.onReplace : onAdd)
          }
          type="button"
        >
          {addLabel}
        </button>
        {frame && !replacing ? (
          <button
            className="studio__button"
            disabled={busy || !ready}
            onClick={() => void run(frame.onBackground)}
            title="Fills the frame, behind every layer"
            type="button"
          >
            <ImageIcon size={14} /> Set as background
          </button>
        ) : null}
        <button
          className="studio__button"
          disabled={!(filter && def) || naming !== null}
          onClick={() => def && setNaming(`My ${def.name}`)}
          type="button"
        >
          Save as mine
        </button>
      </div>

      {source ? (
        <section className="filter-studio__library">
          <FilterBrowser
            aspect={size.w / Math.max(1, size.h)}
            filter={filter}
            mine={mine}
            onPick={setFilter}
            url={source}
          />
        </section>
      ) : null}
    </div>
  );
}
