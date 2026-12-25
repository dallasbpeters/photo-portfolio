import type { FilterControl } from "./filterModel";

/** Short ways to write a filter's controls (filterLibrary.ts, filtersMore.ts, filtersMore2.ts). */

export const range = (
  key: string,
  label: string,
  group: string,
  to: [number, string][],
  min: number,
  max: number,
  value: number,
  step = (max - min) / 100
): FilterControl => ({
  default: value,
  group,
  key,
  label,
  max,
  min,
  step,
  to,
  type: "range",
});

export const color = (
  key: string,
  label: string,
  group: string,
  to: [number, string][],
  value: string
): FilterControl => ({ default: value, group, key, label, to, type: "color" });

const WORD_BOUNDARY = /([a-z])([A-Z0-9])/g;
const FIRST_CHAR = /^./;

export const select = (
  key: string,
  label: string,
  group: string,
  to: [number, string][],
  options: string[],
  value: string
): FilterControl => ({
  default: value,
  group,
  key,
  label,
  options: options.map((o) => ({
    label: o
      .replace(WORD_BOUNDARY, "$1 $2")
      .replace(FIRST_CHAR, (c) => c.toUpperCase()),
    value: o,
  })),
  to,
  type: "select",
});

/**
 * A one-ink halftone. The library's "classic" halftone doesn't follow a
 * photograph's tones (dark leaves came out as bare paper), so it is the
 * four-color screen with only its black ink showing: the other three inks
 * are set to the paper's color by ONE_INK_PAPER.
 */
export const ONE_INK = { style: "cmyk" } as const;

/** Where a one-ink halftone's paper color goes: the paper and the three unused inks. */
export const ONE_INK_PAPER = (index: number): [number, string][] => [
  [index, "paperColor"],
  [index, "cyanColor"],
  [index, "magentaColor"],
  [index, "yellowColor"],
];
