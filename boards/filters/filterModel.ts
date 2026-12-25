import type { ShaderConfig, ShaderLayer } from "../shaders/shaderConfig";
import { layersOfChain } from "../shaders/shaderStack";

/**
 * A filter on a picture: a named stack of the shader library's effects (a
 * print, a screen, a film), with a few plain controls that each drive one
 * or more settings inside the stack.
 *
 * Stored on the picture item as `config.filter`, live: the board draws the
 * picture through the stack, and the filter can be changed or taken off at
 * any time until it is flattened into a new image.
 */

export interface FilterControl {
  default: number | string | boolean;
  /** The panel group it sits in: Color, Shape, Texture, Distortion, Tone. */
  group: string;
  key: string;
  label: string;
  max?: number;
  min?: number;
  options?: { label: string; value: string }[];
  step?: number;
  /** Where its value goes: [effect index, setting], in the stack below. */
  to: [number, string][];
  type: "range" | "color" | "select" | "toggle";
}

export interface FilterEffect {
  name: string;
  props?: Record<string, unknown>;
}

export interface FilterDef {
  /** A saved filter's library filter, which it is rebuilt from. */
  base?: string;
  blurb: string;
  /** The panel section it is listed in: Print, Paint, Screen… */
  category?: string;
  controls: FilterControl[];
  /** The effects, the last applied first: [0] is on top. */
  effects: FilterEffect[];
  id: string;
  name: string;
}

/** What a picture stores: which filter, and the controls changed from it. */
export interface ItemFilter {
  /** A saved filter's own definition, when it is not one of the library's. */
  custom?: FilterDef;
  id: string;
  /** Strength of the whole filter over the picture, 0 to 1. */
  mix?: number;
  values: Record<string, unknown>;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** The filter an item stores, or null. */
export const filterOf = (
  config: Record<string, unknown> | null | undefined
): ItemFilter | null => {
  const raw = config?.filter;
  if (!(isRecord(raw) && typeof raw.id === "string")) {
    return null;
  }
  return {
    custom: isRecord(raw.custom)
      ? (raw.custom as unknown as FilterDef)
      : undefined,
    id: raw.id,
    mix: typeof raw.mix === "number" ? raw.mix : undefined,
    values: isRecord(raw.values) ? raw.values : {},
  };
};

/** A control's value: what the picture set, else the filter's default. */
export const controlValue = (
  control: FilterControl,
  filter: ItemFilter
): unknown =>
  control.key in filter.values ? filter.values[control.key] : control.default;

/**
 * The stack the filter draws, its controls' values set into it. The picture
 * itself goes in at the bottom when it is drawn (withImage).
 */
export const filterStack = (
  def: FilterDef,
  filter: ItemFilter
): ShaderConfig => {
  const props = def.effects.map((effect) => ({ ...effect.props }));
  for (const control of def.controls) {
    const value = controlValue(control, filter);
    for (const [index, key] of control.to) {
      const target = props[index];
      if (target) {
        target[key] = value;
      }
    }
  }
  const effects: ShaderLayer[] = def.effects.map((effect, index) => ({
    id: `filter-${def.id}-${index}`,
    name: effect.name,
    props: props[index] ?? {},
  }));
  return {
    imageFit: "cover",
    layers: layersOfChain({ effects, source: null }),
  };
};

/** The groups a filter's controls fall in, in the order they first appear. */
export const groupsOf = (def: FilterDef): [string, FilterControl[]][] => {
  const groups = new Map<string, FilterControl[]>();
  for (const control of def.controls) {
    const list = groups.get(control.group) ?? [];
    list.push(control);
    groups.set(control.group, list);
  }
  return [...groups];
};
