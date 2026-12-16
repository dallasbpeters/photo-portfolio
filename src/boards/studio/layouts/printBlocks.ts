import type { StudioParam, StudioSection, StudioValues } from "../types";
import { imageRatio } from "./layoutControls";
import type { SetText } from "./layoutKit";
import { rolesOf } from "./layoutRoles";
import type { LayoutKit } from "./layoutTool";
import { shifted } from "./tape";

/**
 * Each part of a card or letterhead as a thing of its own: its size, and how
 * far it is moved from where the layout puts it. With nothing set, a piece is
 * drawn exactly as the layout alone draws it.
 *
 * Kept apart from printParams.ts, whose settings the brand guide's stationery
 * pages have too: these are for the piece itself (brandLayouts.ts).
 */

export type PrintBlock =
  | "Contact"
  | "Letter"
  | "Logo"
  | "Name"
  | "Tagline"
  | "Title";

/** The layouts' ids, as printLayouts.ts has them (which reads this file). */
const FRONT = "business-card";
const BACK = "business-card-back";
const LETTER = "letterhead";

const num = (v: StudioValues, key: string, start: number): number => {
  const value = v[key];
  const n = Number(value);
  return value === "" || value === null || !Number.isFinite(n) ? start : n;
};

/** How much bigger or smaller a part's type is than the layout sets it. */
export const blockScale = (v: StudioValues, block: PrintBlock): number =>
  Math.min(4, Math.max(0.2, num(v, `print${block}Size`, 100) / 100));

/** How far a part is moved, in the page's own pixels. */
export const blockShift = (k: LayoutKit, block: PrintBlock) => ({
  x: (k.W * num(k.v, `print${block}X`, 0)) / 100,
  y: (k.H * num(k.v, `print${block}Y`, 0)) / 100,
});

/** A part drawn where it was moved to. */
export const movedSvg = (
  k: LayoutKit,
  block: PrintBlock,
  draw: () => string
): string => {
  const { x, y } = blockShift(k, block);
  return x || y ? shifted(x, y, draw) : draw();
};

/** Text drawn where it was moved to; its height stays what the layout used. */
export const movedText = (
  k: LayoutKit,
  block: PrintBlock,
  draw: () => SetText
): SetText => {
  let set: SetText | undefined;
  const svg = movedSvg(k, block, () => {
    set = draw();
    return set.svg;
  });
  return { h: set?.h ?? 0, size: set?.size ?? 0, svg };
};

/**
 * The logo's box for the size asked. A square that the logo sits inside, as
 * the layouts have always had; or the logo's own shape at that height, so a
 * wide wordmark isn't shrunk to fit a square.
 */
export const logoBoxOf = (
  k: LayoutKit,
  size: number,
  widest: number
): { h: number; w: number } => {
  if (k.v.logoHidden === true) {
    return { h: 0, w: 0 };
  }
  const ratio = k.v.logoNatural && k.image ? imageRatio(k.image) : 1;
  const w = size * ratio;
  return w > widest && k.v.logoNatural
    ? { h: widest / ratio, w: widest }
    : { h: size, w };
};

const on =
  (...ids: string[]) =>
  (v: StudioValues): boolean =>
    ids.includes(String(v.layout));

const range = (
  key: string,
  label: string,
  [start, min, max, step]: [number, number, number, number],
  section: string,
  when: (v: StudioValues) => boolean
): StudioParam => ({
  default: start,
  key,
  label,
  max,
  min,
  section,
  step,
  type: "range",
  when,
});

const sectionOf = (block: PrintBlock) => `print-${block.toLowerCase()}`;

const blockParams = (
  block: PrintBlock,
  when: (v: StudioValues) => boolean
): StudioParam[] => [
  ...(block === "Logo"
    ? []
    : [
        range(
          `print${block}Size`,
          "Size (%)",
          [100, 30, 300, 5],
          sectionOf(block),
          when
        ),
      ]),
  range(
    `print${block}X`,
    "Move across",
    [0, -80, 80, 0.5],
    sectionOf(block),
    when
  ),
  range(
    `print${block}Y`,
    "Move up or down",
    [0, -80, 80, 0.5],
    sectionOf(block),
    when
  ),
];

/** The settings for each part, offered on the piece that has it. */
export const PRINT_BLOCK_PARAMS: StudioParam[] = [
  {
    default: false,
    key: "logoNatural",
    label: "Keep the logo's own shape",
    section: sectionOf("Logo"),
    type: "checkbox",
    when: on(FRONT, BACK, LETTER),
  },
  {
    default: false,
    key: "logoHidden",
    label: "No logo",
    section: sectionOf("Logo"),
    type: "checkbox",
    when: on(FRONT, BACK, LETTER),
  },
  ...blockParams("Logo", on(FRONT, BACK, LETTER)),
  ...blockParams("Name", on(FRONT, BACK, LETTER)),
  ...blockParams("Title", on(FRONT)),
  ...blockParams("Tagline", on(BACK)),
  ...blockParams("Contact", on(FRONT, LETTER)),
  {
    default: "",
    key: "printContactRun",
    label: "Lines",
    options: [
      { label: "The layout's", value: "" },
      { label: "All on one line", value: "line" },
      { label: "One under another", value: "stack" },
    ],
    section: sectionOf("Contact"),
    type: "select",
    when: on(FRONT, LETTER),
  },
  {
    default: "",
    key: "printContactAlign",
    label: "Alignment",
    options: [
      { label: "The layout's", value: "" },
      { label: "Left", value: "left" },
      { label: "Centred", value: "center" },
      { label: "Right", value: "right" },
    ],
    section: sectionOf("Contact"),
    type: "select",
    when: on(FRONT, LETTER),
  },
  {
    auto: (v, palette, brand) => rolesOf(palette, v, brand).muted,
    default: "",
    key: "printContactColor",
    label: "Color",
    section: sectionOf("Contact"),
    type: "color",
    when: on(FRONT, LETTER),
  },
  {
    default: true,
    key: "footRule",
    label: "Line over the footer",
    section: sectionOf("Contact"),
    type: "checkbox",
    when: (v) =>
      v.layout === LETTER && String(v.contactPlace || "footer") === "footer",
  },
  ...blockParams("Letter", on(LETTER)),
  {
    auto: (v, palette, brand) => rolesOf(palette, v, brand).ground,
    default: "",
    key: "printBackInk",
    label: "Color of the words",
    section: sectionOf("Tagline"),
    type: "color",
    when: on(BACK),
  },
];

const TITLES: [PrintBlock, string][] = [
  ["Logo", "Logo"],
  ["Name", "Name"],
  ["Title", "Job title"],
  ["Tagline", "Tagline and website"],
  ["Contact", "Contact lines"],
  ["Letter", "The letter"],
];

export const PRINT_BLOCK_SECTIONS: StudioSection[] = TITLES.map(
  ([block, title]) => ({ id: sectionOf(block), open: false, title })
);
