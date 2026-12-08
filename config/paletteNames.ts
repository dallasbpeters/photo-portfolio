import type { PaletteEntry } from "./brandKit.js";
import { paletteIds } from "./paletteBinding.js";

/**
 * Readable names for a palette's CSS variables, for what a kit exports:
 * `--kit-ink` rather than `--kit-qlm8xc`. Each colour is named by its name
 * in the palette (else its role, when the name is one the editor made up,
 * like "Kit qlm8xc"), as a web-safe slug; a second colour with
 * the same name gets `-2`. Inside the kit the ids stay, so renaming a
 * colour never unbinds the styles that use it; only the export is named.
 */

const NOT_SLUG = /[^a-z0-9]+/g;
const EDGES = /^-+|-+$/g;
/** A name the editor gave on its own ("Kit qlm8xc"): not a real name. */
const AUTO_NAME = /^kit [a-z0-9-]+$/i;
/** Names the kit already uses for its other variables. */
const TAKEN = /^(font|space|logo|shadow)(-|$)/;

const slugOf = (text: string) =>
  text.toLowerCase().replace(NOT_SLUG, "-").replace(EDGES, "").slice(0, 40);

/** Each palette id, and the name its variable is exported under. */
export const paletteExportNames = (
  entries: PaletteEntry[]
): Map<string, string> => {
  const ids = paletteIds(entries);
  const used = new Set<string>();
  const names = new Map<string, string>();
  entries.forEach((entry, i) => {
    const id = ids[i] as string;
    const named = AUTO_NAME.test(entry.name.trim()) ? "" : entry.name;
    let base = slugOf(named) || slugOf(entry.role) || id;
    if (TAKEN.test(base)) {
      base = `color-${base}`;
    }
    let name = base;
    for (let n = 2; used.has(name); n += 1) {
      name = `${base}-${n}`;
    }
    used.add(name);
    names.set(id, name);
  });
  return names;
};

const KIT_VAR = /--kit-([a-z0-9-]+)/g;

/** Every `--kit-<id>` in a value (any JSON-able shape) under its name. */
export const namePaletteVars = <T>(value: T, names: Map<string, string>): T => {
  if (!names.size) {
    return value;
  }
  const renamed = JSON.stringify(value).replace(
    KIT_VAR,
    (whole, id: string) => {
      const name = names.get(id);
      return name ? `--kit-${name}` : whole;
    }
  );
  return JSON.parse(renamed) as T;
};
