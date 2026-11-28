import { useState } from "react";
import { toast } from "sonner";
import { useSWRConfig } from "swr";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  COLLECTION_SORTS,
  type CollectionSort,
  isCollectionSort,
} from "../../../config/collectionSort.js";
import { collectionsApi } from "../../services/libraryService";
import type { Collection } from "../../types";

/**
 * Puts a collection in order: by name or by date, once, and saved. The
 * order is the collection's own, so it shows the same way everywhere.
 */
export function CollectionSortSelect({
  collectionId,
  onSorted,
}: {
  collectionId: string;
  onSorted: (collection: Collection) => void;
}) {
  const { mutate } = useSWRConfig();
  const [busy, setBusy] = useState(false);
  const sort = async (how: CollectionSort) => {
    setBusy(true);
    try {
      const sorted = await collectionsApi.update(collectionId, { sort: how });
      onSorted(sorted);
      // Everywhere else that shows it (useCollectionImages) reads it again.
      await mutate(["collection", collectionId], sorted, { revalidate: false });
      const label = COLLECTION_SORTS.find((s) => s.value === how)?.label;
      toast.success(`Sorted: ${label?.toLowerCase()}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't sort it");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Select
      items={COLLECTION_SORTS.map((s) => ({ label: s.label, value: s.value }))}
      onValueChange={(next) => {
        if (isCollectionSort(next)) {
          void sort(next);
        }
      }}
      value=""
    >
      <SelectTrigger
        aria-label="Sort this collection"
        disabled={busy}
        size="sm"
      >
        <SelectValue placeholder={busy ? "Sorting…" : "Sort…"} />
      </SelectTrigger>
      <SelectContent>
        {COLLECTION_SORTS.map((s) => (
          <SelectItem key={s.value} value={s.value}>
            {s.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
