import { useState } from "react";
import { stackHolding } from "../../../config/stackLayout";
import type { BoardItem } from "../../types";

/**
 * What a click on the artboard picks inside an auto layout.
 *
 * - "group": the outermost auto layout first. A click inside the one that is
 *   picked goes one level in, as in Figma, so a card's picture is two clicks
 *   away and the card itself one.
 * - "layer": the layer under the pointer, however deep it sits.
 */
export type PickLevel = "group" | "layer";

const KEY = "creative:pick-level";

/** The layer and every auto layout around it, innermost first. */
export const chainOf = (layers: readonly BoardItem[], id: string): string[] => {
  const chain = [id];
  for (;;) {
    const holder = stackHolding(layers, chain.at(-1) ?? id);
    if (!holder || chain.includes(holder.id)) {
      return chain;
    }
    chain.push(holder.id);
  }
};

/** The layer a click on `id` picks, given what is picked already. */
export const pickTarget = (
  layers: readonly BoardItem[],
  id: string,
  selectedIds: readonly string[],
  level: PickLevel
): string => {
  if (level === "layer") {
    return id;
  }
  const chain = chainOf(layers, id);
  // Picked already, or inside what is picked: one level further in.
  const picked = chain.findIndex((c) => selectedIds.includes(c));
  if (picked >= 0) {
    return chain[Math.max(0, picked - 1)] ?? id;
  }
  // Beside what is picked, in the same auto layout: the same level.
  for (const sel of selectedIds) {
    const holder = stackHolding(layers, sel);
    const at = holder ? chain.indexOf(holder.id) : -1;
    if (at > 0) {
      return chain[at - 1] ?? id;
    }
  }
  return chain.at(-1) ?? id;
};

const stored = (): PickLevel => {
  try {
    return localStorage.getItem(KEY) === "layer" ? "layer" : "group";
  } catch {
    return "group";
  }
};

/** The pick level, remembered in this browser. */
export const usePickLevel = () => {
  const [level, setLevel] = useState<PickLevel>(stored);
  const set = (next: PickLevel) => {
    setLevel(next);
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // Private mode: it holds for this visit.
    }
  };
  return [level, set] as const;
};
