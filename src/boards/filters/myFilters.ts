import { useMemo } from "react";
import { presetsApi, type StudioPreset, usePresets } from "../studio/presets";
import { filterById } from "./filterLibrary";
import type { FilterDef, ItemFilter } from "./filterModel";

/**
 * Your own filters: a library filter saved with your settings, under a name.
 * Kept on the site with the Studio's presets (api/_lib/studioPresets.ts), so
 * they are there on every machine and in the frame editor as on the board.
 *
 * A preset stores which library filter it starts from (`base`), its strength
 * (`mix`) and the controls you changed, flat. The filter is rebuilt from the
 * library each time, so it takes any later improvement to the one it is
 * based on.
 */

const TOOL = "board-filter";

/** The saved filter as a definition: its base with your settings as defaults. */
export const savedFilterOf = (preset: StudioPreset): FilterDef | null => {
  const { base, mix: _mix, ...values } = preset.values;
  const def = typeof base === "string" ? filterById(base) : undefined;
  if (!def) {
    return null;
  }
  return {
    ...def,
    base: def.id,
    blurb: `Your ${def.name}`,
    controls: def.controls.map((control) =>
      control.key in values
        ? { ...control, default: values[control.key] as never }
        : control
    ),
    id: `mine-${preset.id}`,
    name: preset.name,
  };
};

export const useMyFilters = () => {
  const { drop, keep, presets } = usePresets(TOOL);
  const filters = useMemo(
    () =>
      presets.flatMap((preset) => {
        const def = savedFilterOf(preset);
        return def ? [{ def, presetId: preset.id }] : [];
      }),
    [presets]
  );

  /** The filter as it is set on a picture, saved under a name. */
  const save = async (
    def: FilterDef,
    filter: ItemFilter,
    name: string
  ): Promise<FilterDef | null> => {
    // The settings the picture shows: a saved filter's own defaults, then
    // whatever was changed on top of them.
    const values = Object.fromEntries(
      def.controls.map((control) => [
        control.key,
        control.key in filter.values
          ? filter.values[control.key]
          : control.default,
      ])
    );
    const preset = await presetsApi.save({
      name,
      tool: TOOL,
      values: {
        ...values,
        base: def.base ?? def.id,
        ...(filter.mix === undefined ? {} : { mix: filter.mix }),
      },
    });
    keep(preset);
    return savedFilterOf(preset);
  };

  const remove = async (presetId: string) => {
    await presetsApi.remove(presetId);
    drop(presetId);
  };

  return { filters, remove, save };
};
