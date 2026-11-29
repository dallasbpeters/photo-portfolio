import { useSyncExternalStore } from "react";
import type { FilterDef, ItemFilter } from "./filterModel";

/**
 * Your own filters: a library filter saved with your settings as its new
 * defaults, under a name you give it. Kept in this browser.
 */

const KEY = "board-filters:mine";
const listeners = new Set<() => void>();

const read = (): FilterDef[] => {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(raw) ? (raw as FilterDef[]) : [];
  } catch {
    return [];
  }
};

let mine = read();

const write = (next: FilterDef[]) => {
  mine = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // A private window can refuse storage; the list holds for now.
  }
  for (const listener of listeners) {
    listener();
  }
};

export const useMyFilters = (): FilterDef[] =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => mine
  );

/**
 * The filter as it is set on a picture, saved under a name: the settings
 * become its defaults. Returns the new filter.
 */
export const saveMyFilter = (
  def: FilterDef,
  filter: ItemFilter,
  name: string
): FilterDef => {
  const saved: FilterDef = {
    ...def,
    blurb: `Your ${def.name}`,
    controls: def.controls.map((control) =>
      control.key in filter.values
        ? { ...control, default: filter.values[control.key] as never }
        : control
    ),
    id: `mine-${Date.now().toString(36)}`,
    name,
  };
  write([...mine, saved]);
  return saved;
};

export const removeMyFilter = (id: string) =>
  write(mine.filter((filter) => filter.id !== id));
