import { useEffect, useState } from "react";
import useSWR from "swr";
import { defOf } from "../../boards/filters/filterLibrary";
import { filterOf } from "../../boards/filters/filterModel";
import { flattenFilter } from "../../boards/filters/filterRender";
import type { BoardItem } from "../../types";

/**
 * A picture placed in a brand guide slot, as the board shows it: with its
 * live filter drawn in (filters/), not the bare source. Drawn once per
 * filter setting and kept; the bare picture shows while it draws, or if the
 * filter cannot be drawn.
 */
/** A slot is at most a guide's width: sharp there, and quick to draw. */
const SLOT_SIDE = 1600;

export function SlotImage({ item, url }: { item: BoardItem; url: string }) {
  const filter = filterOf(item.config);
  const def = filter ? defOf(filter) : null;
  const { data: blob } = useSWR(
    filter && def ? ["guide-slot-filter", url, JSON.stringify(filter)] : null,
    () => (filter && def ? flattenFilter(def, filter, url, SLOT_SIDE) : null),
    { revalidateOnFocus: false, revalidateOnReconnect: false }
  );
  const [filtered, setFiltered] = useState("");
  useEffect(() => {
    if (!blob) {
      setFiltered("");
      return;
    }
    const local = URL.createObjectURL(blob);
    setFiltered(local);
    return () => URL.revokeObjectURL(local);
  }, [blob]);
  return (
    <img
      alt={item.body || ""}
      height={item.height}
      loading="lazy"
      src={filtered || url}
      width={item.width}
    />
  );
}
