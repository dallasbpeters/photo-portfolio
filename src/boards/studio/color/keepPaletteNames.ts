import type { PaletteEntry } from "../../../../config/brandKit.js";
import { paletteIds } from "../../../../config/paletteBinding.js";

/**
 * New colors saved into a kit's palette, the kit keeping its names.
 *
 * A palette's names and roles are what the kit's styles and components are
 * written against ("Primary" is the button color), so a save changes the
 * colors and keeps those: each place keeps the name and role it had.
 * `loaded` (the entries the colors came from, maybe another kit's) only
 * names a place the kit had nothing in. Colors the kit had past the end of
 * the new ones stay too: different semantic roles can share a color.
 */
export const keepPaletteNames = (
  target: PaletteEntry[],
  values: string[],
  loaded?:
    | (
        | {
            group?: string;
            name?: string;
            role?: string;
            ramp?: PaletteEntry["ramp"];
          }
        | null
        | undefined
      )[]
    | null
): PaletteEntry[] => {
  const ids = paletteIds(target);
  const next = values.map((raw, i) => {
    const value = raw.toLowerCase();
    const had = target[i];
    const from = loaded?.[i];
    const ramp = had?.ramp ?? from?.ramp;
    const name = had?.name || from?.name || "";
    const role = had?.role || from?.role || "";
    return {
      ...(had && (had.id || had.name !== name || had.role !== role)
        ? { id: ids[i] }
        : {}),
      ...((had?.group ?? from?.group)
        ? { group: had?.group ?? from?.group }
        : {}),
      ...(ramp ? { ramp } : {}),
      name,
      role,
      value,
    };
  });
  return [...next, ...target.slice(values.length)];
};
