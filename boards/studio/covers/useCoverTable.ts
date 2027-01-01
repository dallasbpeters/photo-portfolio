import { useState } from "react";
import useSWR from "swr";
import type { KitAirtable } from "../../../config/airtable";
import { airtableApi } from "../../../services/airtableApi";

/**
 * The Airtable table covers are filled from: one picked here, or else the one
 * the brand is linked to for the Canvas. Picking here leaves that link alone,
 * and is kept for each brand in this browser.
 */

const keyOf = (kitId: string) => `studio:cover-table:${kitId}`;

const readTable = (kitId: string): KitAirtable | null => {
  try {
    const raw = JSON.parse(
      localStorage.getItem(keyOf(kitId)) ?? "null"
    ) as Partial<KitAirtable> | null;
    return typeof raw?.baseId === "string" &&
      typeof raw.tableId === "string" &&
      typeof raw.label === "string"
      ? { baseId: raw.baseId, label: raw.label, tableId: raw.tableId }
      : null;
  } catch {
    return null;
  }
};

export const useCoverTable = (kitId: string) => {
  const link = useSWR(["airtable-link", kitId], () => airtableApi.link(kitId));
  const [picked, setPicked] = useState(() => readTable(kitId));
  const table = picked ?? link.data?.link ?? null;
  const content = useSWR(
    table ? ["airtable-records", kitId, table.tableId] : null,
    () => airtableApi.records(kitId, picked)
  );
  return {
    content,
    link,
    /** Null when it is the brand's own link. */
    picked,
    pickTable: (next: KitAirtable) => {
      setPicked(next);
      try {
        localStorage.setItem(keyOf(kitId), JSON.stringify(next));
      } catch {
        // Private windows and full storage: it holds until the page closes.
      }
    },
    table,
  };
};
