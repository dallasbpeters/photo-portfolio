import { useMemo, useState } from "react";
import { lastValues, rememberValues } from "../presets";
import type { StudioValues } from "../types";

/**
 * A tool's settings, with the colors picked by hand kept for the brand they
 * were picked in. Everything else is the same whatever the brand.
 *
 * Kept together, a color picked once stayed through every change of brand, as
 * a picked color wins over the brand's own. Apart, another brand shows its own
 * colors, or the ones last picked there.
 */

type Picks = Record<string, StudioValues>;

/** Where the picks made with no brand are kept. */
const NO_BRAND = "none";

const keyOf = (tool: string) => `studio:brand-colors:${tool}`;

const readPicks = (tool: string): Picks => {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(keyOf(tool)) ?? "{}");
    return raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Picks)
      : {};
  } catch {
    return {};
  }
};

const rememberPicks = (tool: string, picks: Picks) => {
  try {
    localStorage.setItem(keyOf(tool), JSON.stringify(picks));
  } catch {
    // Private windows and full storage: the picks hold until the page closes.
  }
};

export const useBrandValues = ({
  brand,
  colors,
  defaults,
  tool,
}: {
  /** The brand in use, by id. */
  brand: string | null;
  /** The settings that are colors. Empty means the brand's own. */
  colors: readonly string[];
  defaults: StudioValues;
  tool: string;
}): readonly [StudioValues, (next: StudioValues) => void] => {
  const noColors = Object.fromEntries(colors.map((key) => [key, ""]));
  const [shared, setShared] = useState<StudioValues>(() => ({
    ...defaults,
    ...lastValues(tool),
    ...noColors,
  }));
  const [picks, setPicks] = useState<Picks>(() => readPicks(tool));
  const at = brand ?? NO_BRAND;

  const set = (next: StudioValues) => {
    const rest = { ...next, ...noColors };
    setShared(rest);
    rememberValues(tool, rest);
    const all = {
      ...picks,
      [at]: Object.fromEntries(
        colors.filter((key) => next[key]).map((key) => [key, next[key] ?? ""])
      ),
    };
    setPicks(all);
    rememberPicks(tool, all);
  };
  const values = useMemo(
    () => ({ ...shared, ...picks[at] }),
    [at, picks, shared]
  );
  return [values, set];
};
