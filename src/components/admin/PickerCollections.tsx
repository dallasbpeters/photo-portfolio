import { useState } from "react";
import useSWR from "swr";
import { useCollections } from "../../hooks/useCollections";
import { collectionsApi } from "../../services/libraryService";
import { Grid, kept, type Pick } from "./PickerGrid";

/**
 * The image picker's Collections tab: each collection in the Library by
 * name, and the pictures in the one chosen.
 */
export function PickerCollections({
  onPick,
  taken,
}: {
  onPick: (p: Pick) => void;
  taken: Set<string>;
}) {
  const { collections, isLoading } = useCollections();
  const [chosen, setChosen] = useState<string | null>(null);
  const id = chosen ?? collections[0]?.id ?? null;
  const { data, isLoading: loadingItems } = useSWR(
    id ? ["collection", id] : null,
    () => collectionsApi.get(id as string)
  );
  if (isLoading) {
    return <p className="brand-kit__hint">Loading…</p>;
  }
  if (collections.length === 0) {
    return <p className="brand-kit__hint">No collections yet.</p>;
  }
  const picks: Pick[] = (data?.items ?? [])
    .filter((item) => item.kind === "image")
    .map((item) => ({
      id: item.id,
      label: item.title ?? item.alt ?? "",
      resolve: kept(item.url),
      thumb: item.url,
      url: item.url,
    }));
  return (
    <>
      <div className="brand-images__tabs">
        {collections.map((c) => (
          <button
            aria-pressed={c.id === id}
            key={c.id}
            onClick={() => setChosen(c.id)}
            type="button"
          >
            {c.name}
            {typeof c.itemCount === "number" ? ` (${c.itemCount})` : ""}
          </button>
        ))}
      </div>
      {loadingItems ? <p className="brand-kit__hint">Loading…</p> : null}
      {!loadingItems && picks.length === 0 ? (
        <p className="brand-kit__hint">No pictures in this collection.</p>
      ) : null}
      <Grid items={picks} onPick={onPick} taken={taken} />
    </>
  );
}
