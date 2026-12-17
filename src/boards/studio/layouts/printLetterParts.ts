import type { StudioParam, StudioSection, StudioValues } from "../types";
import { mixed } from "./colorMath";
import { rect } from "./layoutKit";
import { type Roles, rolesOf } from "./layoutRoles";

/**
 * The letterhead's sections, each with settings of its own: a band of color
 * behind the header, the footer or the side column, a panel behind the
 * letter, and the color, thickness and reach of each rule.
 *
 * Every one starts off, or at the layout's own color and size, so a
 * letterhead saved before these existed is drawn exactly as it was.
 */

const LETTER = "letterhead";
const HEX6 = /^#[\da-f]{6}$/i;

const num = (v: StudioValues, key: string, start: number): number => {
  const value = v[key];
  const n = Number(value);
  return value === "" || value === null || !Number.isFinite(n) ? start : n;
};

/** A picked hex color under `key`, else the fallback. */
export const partInk = (
  v: StudioValues,
  key: string,
  fallback: string
): string => {
  const value = v[key];
  return typeof value === "string" && HEX6.test(value) ? value : fallback;
};

/** A rule's thickness: the layout's own, times the % set under `key`. */
export const ruleWeight = (
  v: StudioValues,
  key: string,
  base: number
): number => Math.max(0.5, base * Math.max(0.05, num(v, key, 100) / 100));

/** How far a band reaches past where the layout ends it, in page pixels. */
export const bandGrow = (v: StudioValues, key: string, H: number): number =>
  (H * num(v, key, 0)) / 100;

/** The color a band takes when none is picked: a pale tint of the accent. */
export const bandAuto = (r: Roles) =>
  mixed(r.decor ?? r.accent, r.ground, 0.85);
/** A panel behind the letter: the ink, almost all the way to the ground. */
export const panelAuto = (r: Roles) => mixed(r.ink, r.ground, 0.94);

/**
 * A band of color, when `key` is ticked: drawn in `${key}Color` (else the
 * fallback) at `${key}Opacity`.
 */
export const band = (
  v: StudioValues,
  key: string,
  box: { h: number; w: number; x: number; y: number },
  fallback: string
): string => {
  if (v[key] !== true || box.w <= 0 || box.h <= 0) {
    return "";
  }
  const fill = partInk(v, `${key}Color`, fallback);
  const opacity = Math.min(1, Math.max(0, num(v, `${key}Opacity`, 100) / 100));
  const shape = rect(box.x, box.y, box.w, box.h, fill);
  return opacity === 1 ? shape : `<g opacity="${opacity}">${shape}</g>`;
};

/* ------------------------------------------------------------- settings */

const isLetter = (v: StudioValues) => v.layout === LETTER;
const placeOf = (v: StudioValues) => String(v.contactPlace || "footer");
const footer = (v: StudioValues) => isLetter(v) && placeOf(v) === "footer";
const side = (v: StudioValues) => isLetter(v) && placeOf(v) === "side";
const ticked =
  (key: string, also: (v: StudioValues) => boolean) => (v: StudioValues) =>
    also(v) && v[key] === true;
const shown =
  (key: string, also: (v: StudioValues) => boolean) => (v: StudioValues) =>
    also(v) && v[key] !== false;

type Auto = (r: Roles, v: StudioValues) => string;

const color = (
  key: string,
  label: string,
  section: string,
  when: (v: StudioValues) => boolean,
  auto: Auto
): StudioParam => ({
  auto: (v, palette, brand) => auto(rolesOf(palette, v, brand), v),
  default: "",
  key,
  label,
  section,
  type: "color",
  when,
});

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

const check = (
  key: string,
  label: string,
  section: string,
  when: (v: StudioValues) => boolean
): StudioParam => ({
  default: false,
  key,
  label,
  section,
  type: "checkbox",
  when,
});

/** A band's four settings: on, its color, opacity and, maybe, its reach. */
const bandParams = (
  key: string,
  label: string,
  section: string,
  when: (v: StudioValues) => boolean,
  auto: Auto,
  grow?: string
): StudioParam[] => [
  check(key, label, section, when),
  color(`${key}Color`, "Color", section, ticked(key, when), auto),
  range(
    `${key}Opacity`,
    "Opacity (%)",
    [100, 0, 100, 1],
    section,
    ticked(key, when)
  ),
  ...(grow
    ? [range(`${key}Grow`, grow, [0, -30, 60, 0.5], section, ticked(key, when))]
    : []),
];

/** A rule's settings: its color, thickness and whether it runs edge to edge. */
const ruleParams = (
  prefix: string,
  section: string,
  when: (v: StudioValues) => boolean,
  auto: Auto
): StudioParam[] => [
  color(`${prefix}Color`, "Line color", section, when, auto),
  range(
    `${prefix}Weight`,
    "Line thickness (%)",
    [100, 10, 2000, 5],
    section,
    when
  ),
  check(`${prefix}Bleed`, "Line runs edge to edge", section, when),
];

export const LETTER_PART_SECTIONS: StudioSection[] = [
  { id: "letter-head", open: false, title: "Header" },
  { id: "letter-side", open: false, title: "Side column" },
  { id: "letter-foot", open: false, title: "Footer" },
];

const accentOf: Auto = (r) => r.decor ?? r.accent;
const mutedOf: Auto = (r) => r.muted;

export const LETTER_PART_PARAMS: StudioParam[] = [
  ...bandParams(
    "headBand",
    "Background band",
    "letter-head",
    isLetter,
    bandAuto,
    "Band height, more or less (% of page)"
  ),
  ...ruleParams(
    "headRule",
    "letter-head",
    shown("headRule", isLetter),
    accentOf
  ),
  range(
    "sideWidth",
    "Column width (% of page)",
    [22, 10, 45, 0.5],
    "letter-side",
    side
  ),
  ...bandParams("sideBand", "Background band", "letter-side", side, bandAuto),
  check(
    "sideBandFull",
    "Band starts at the top of the page",
    "letter-side",
    ticked("sideBand", side)
  ),
  check("sideRule", "Line beside the column", "letter-side", side),
  ...ruleParams(
    "sideRule",
    "letter-side",
    ticked("sideRule", side),
    mutedOf
  ).filter((p) => p.key !== "sideRuleBleed"),
  ...bandParams(
    "footBand",
    "Background band",
    "letter-foot",
    footer,
    bandAuto,
    "Band height, more or less (% of page)"
  ),
  ...ruleParams("footRule", "letter-foot", shown("footRule", footer), mutedOf),
  color(
    "printNameColor",
    "Color",
    "print-name",
    isLetter,
    (r) => r.head ?? r.ink
  ),
  color(
    "printLetterColor",
    "Color",
    "print-letter",
    isLetter,
    (r) => r.text ?? r.muted
  ),
  range(
    "printLetterLead",
    "Line spacing",
    [1.55, 1, 3, 0.05],
    "print-letter",
    isLetter
  ),
  ...bandParams(
    "letterPanel",
    "Background panel",
    "print-letter",
    isLetter,
    panelAuto
  ),
];
