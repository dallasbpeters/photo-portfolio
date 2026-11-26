import { r2 } from "../rng";
import type { StudioParam, StudioValues } from "../types";

/**
 * Settings and helpers the drawn-pattern tools share (Tiles, Contours, Warp
 * Grid, Packing): the colors, the ground under the pattern, a seed.
 */

export const colorParams = (count: number, label: string): StudioParam[] => [
  { count, key: "colors", label, max: 8, type: "colors" },
];

export const groundParams = (bg: string): StudioParam[] => [
  {
    default: true,
    key: "fill",
    label: "Fill the background",
    type: "checkbox",
  },
  {
    default: bg,
    key: "bg",
    label: "Background",
    type: "color",
    when: (v) => v.fill !== false,
  },
  { key: "seed", label: "Variation", type: "seed" },
];

export const groundOf =
  (bg: string) =>
  (v: StudioValues): string | null =>
    v.fill === false ? null : String(v.bg || bg);

/** True when the setting `key` is one of `values`. */
export const isOneOf =
  (key: string, fallback: string, ...values: string[]) =>
  (v: StudioValues) =>
    values.includes(String(v[key] || fallback));

/** A point in path data. */
export const pt = (x: number, y: number) => `${r2(x)} ${r2(y)}`;

/** Path data along points, as one open line. */
export const lineThrough = (points: readonly [number, number][]) =>
  points.map(([x, y], i) => `${i === 0 ? "M" : "L"}${pt(x, y)}`).join("");

/** Collects path data by color, so each color is one path in the file. */
export const byColor = () => {
  const paths = new Map<string, string[]>();
  return {
    add: (color: string, d: string) => {
      const list = paths.get(color) ?? [];
      list.push(d);
      paths.set(color, list);
    },
    entries: () =>
      [...paths].map(([color, parts]) => ({ color, d: parts.join("") })),
  };
};
