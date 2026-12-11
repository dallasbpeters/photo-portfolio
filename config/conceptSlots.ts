import { cleanTriggers, type StateTrigger } from "./componentTriggers.js";
import { type ConceptFlex, cleanFlex } from "./conceptFlex.js";
import { PANEL_CHEVRON } from "./conceptIcon.js";
import { bounded } from "./conceptValues.js";
import {
  cleanInteractions,
  type PageInteractions,
} from "./pageInteractions.js";
import type {
  ReviewConceptElement,
  ReviewConceptElementKind,
} from "./reviewConcept.js";

/**
 * Slots: the places inside a card or panel that hold other elements. Each
 * slot has its own layout — a row, a column or a grid, with its gap, padding
 * and alignment — and its own list of elements, any kind, in any mix.
 *
 * A card or panel draws header, body and footer in that order. Its own text
 * (a card's icon, title and body; a panel's title) leads the header. An
 * empty slot is not drawn, and a header with no text and nothing in it is
 * not drawn either.
 */

export const SLOT_NAMES = ["header", "body", "footer", "hide"] as const;
export type ConceptSlotName = (typeof SLOT_NAMES)[number];

export type SlotStyleField =
  | "layout"
  | "alignment"
  | "columns"
  | "wrap"
  | "fill"
  | "flex"
  | "gap"
  | "paddingX"
  | "paddingY"
  | "leadPlace";
export type SlotStyleProp = `${ConceptSlotName}${Capitalize<SlotStyleField>}`;

export const SLOT_STYLE_FIELDS: readonly SlotStyleField[] = [
  "layout",
  "alignment",
  "columns",
  "wrap",
  "fill",
  "flex",
  "gap",
  "paddingX",
  "paddingY",
  "leadPlace",
];

export const slotStyleProp = (
  slot: ConceptSlotName,
  field: SlotStyleField
): SlotStyleProp =>
  `${slot}${field[0].toUpperCase()}${field.slice(1)}` as SlotStyleProp;

/**
 * The slots laid out top to bottom. `hide` is a panel's own: what it holds
 * (a close button, an ✕) sits in the panel's top-right corner, and a click
 * on it slides the panel away (src/components/review/ConceptPanelPreview).
 */
export const LAYOUT_SLOTS = ["header", "body", "footer"] as const;

/** Where a panel slides in from as it appears, and back out to. */
export const SLIDE_SIDES = ["right", "left", "top", "bottom"] as const;
export type SlideSide = (typeof SLIDE_SIDES)[number];

export const SLOT_LAYOUTS = ["column", "row", "grid"] as const;

/**
 * Where a card's or panel's title sits in its header: beside the header's
 * items (the default), under them, as a kicker row of badges reads, or over
 * them.
 */
export const LEAD_PLACES = ["beside", "below", "above"] as const;
export type LeadPlace = (typeof LEAD_PLACES)[number];
export type ConceptSlotLayout = (typeof SLOT_LAYOUTS)[number];

export const SLOT_ALIGNS = ["start", "center", "end", "stretch"] as const;
export type ConceptSlotAlign = (typeof SLOT_ALIGNS)[number];

export const SLOT_JUSTIFIES = [
  "start",
  "center",
  "end",
  "between",
  "around",
  "evenly",
] as const;
export type ConceptSlotJustify = (typeof SLOT_JUSTIFIES)[number];

/** Where a section's slot sits among its words (ConceptSlot place). */
export type SlotPlace = "before" | "heading";

export interface ConceptSlot {
  /** Cross-axis alignment of the slot's elements. Default start. */
  align?: ConceptSlotAlign;
  /** Clips what spills past the box, as Framer's Clip content. */
  clip?: boolean;
  /**
   * Grid only: as many columns as fit, each at least this wide (Framer's
   * "min width" columns). Overrides `columns` when set above 0.
   */
  columnMin?: number;
  /** Grid only: how many equal columns. */
  columns?: number;
  /**
   * Grid only: each column's width, in order, as "2fr 1fr", "320px 1fr" or
   * "40% 60%". Sets the columns' count too; a least width (columnMin) wins.
   */
  columnWidths?: string;
  disclosureLabel?: string;
  elements: ReviewConceptElement[];
  /** Each element grows to share the slot's full width. */
  fill?: boolean;
  flex?: ConceptFlex;
  /**
   * Groups only: the group spans its row, its elements keeping their own
   * size, so Align and Justify place them (Fill, which stretches each one,
   * is separate).
   */
  full?: boolean;
  gap?: number;
  initialState?: number;
  /** Interactions carried by a placed component, using its own child IDs. */
  interactions?: PageInteractions;
  /** Main-axis distribution: "between" pushes the first and last apart. */
  justify?: ConceptSlotJustify;
  layout?: ConceptSlotLayout;
  /** A header's title, beside its items or stacked with them (LEAD_PLACES). */
  leadPlace?: LeadPlace;
  /** One side's padding, over `paddingY` or `paddingX` for that side. */
  paddingBottom?: number;
  paddingLeft?: number;
  paddingRight?: number;
  paddingTop?: number;
  paddingX?: number;
  paddingY?: number;
  /**
   * A section's, chapter's or Stage card's slot: where it sits among the
   * words. After them when unset; before them; or in place of the heading
   * (a logo where the title was).
   */
  place?: SlotPlace;
  /** Grid and wrapping rows: the gap between rows, else `gap`. */
  rowGap?: number;
  /** Grid only: every row's height in px; 0 or unset fits the content. */
  rowHeight?: number;
  /** Grid only: how many rows the grid sets out; unset adds rows as needed. */
  rows?: number;
  stateful?: boolean;
  /** Stateful only: what moves the component between its variants. */
  triggers?: StateTrigger[];
  wrap?: boolean;
}

export type ConceptSlots = Partial<Record<ConceptSlotName, ConceptSlot>>;

const ANY_SIZE = [0, Number.POSITIVE_INFINITY] as const;

export const SLOT_LIMITS = {
  columnMin: [0, 2000],
  columns: [1, 12],
  gap: [0, 400],
  paddingBottom: ANY_SIZE,
  paddingLeft: ANY_SIZE,
  paddingRight: ANY_SIZE,
  paddingTop: ANY_SIZE,
  paddingX: ANY_SIZE,
  paddingY: ANY_SIZE,
  rowGap: [0, 400],
  rowHeight: [0, 2000],
  rows: [1, 24],
} as const;

export const SLOT_DEFAULTS = {
  columnMin: 0,
  columns: 2,
  gap: 8,
  paddingBottom: 0,
  paddingLeft: 0,
  paddingRight: 0,
  paddingTop: 0,
  paddingX: 0,
  paddingY: 0,
  rowGap: 8,
  rowHeight: 0,
  rows: 1,
} as const;

export const SLOT_STYLE_FIELD_KEYS: Record<SlotStyleField, keyof ConceptSlot> =
  {
    alignment: "align",
    columns: "columns",
    fill: "fill",
    flex: "flex",
    gap: "gap",
    layout: "layout",
    leadPlace: "leadPlace",
    paddingX: "paddingX",
    paddingY: "paddingY",
    wrap: "wrap",
  };

/** The kinds that have slots. */
const SLOT_KINDS = new Set<ReviewConceptElementKind>([
  "accordion",
  "buttonGroup",
  "card",
  "panel",
  // A navbar's header, body and footer are its start, middle and end.
  "navbar",
]);

export const hasSlots = (kind: ReviewConceptElementKind): boolean =>
  SLOT_KINDS.has(kind);

/**
 * How deep slots go: a panel can hold a card, and that card's slots can hold
 * plain elements, but nothing in them has slots of its own.
 */
export const MAX_SLOT_DEPTH = 2;
export const MAX_SLOT_ELEMENTS = 24;

const oneOf = <T extends string>(
  options: readonly T[],
  value: unknown
): T | undefined => (options.includes(value as T) ? (value as T) : undefined);

const number = (
  key: keyof typeof SLOT_LIMITS,
  value: unknown
): Partial<Record<keyof typeof SLOT_LIMITS, number>> =>
  typeof value === "number"
    ? {
        [key]: bounded(
          value,
          SLOT_LIMITS[key][0],
          SLOT_LIMITS[key][1],
          SLOT_DEFAULTS[key]
        ),
      }
    : {};

/** The Framer-style layout numbers, kept only when set. */
const withWidths = (columnWidths: string | undefined) =>
  columnWidths ? { columnWidths } : {};

/** One column's width: a share (fr), pixels, a percentage, rem, or auto. */
const TRACK = /^(?:\d{1,4}(?:\.\d{1,2})?(?:fr|px|%|rem)|auto)$/;
const MAX_TRACKS = 12;
const TRACK_SEPARATOR = /[\s,]+/;

/** Column widths as typed, kept only when every one is a width. */
export const cleanColumnWidths = (value: unknown): string | undefined => {
  if (typeof value !== "string") {
    return;
  }
  const tracks = value.trim().split(TRACK_SEPARATOR).filter(Boolean);
  return tracks.length > 0 &&
    tracks.length <= MAX_TRACKS &&
    tracks.every((t) => TRACK.test(t))
    ? tracks.join(" ")
    : undefined;
};

const SLOT_EXTRA_NUMBERS = [
  "columnMin",
  "paddingBottom",
  "paddingLeft",
  "paddingRight",
  "paddingTop",
  "rowGap",
  "rowHeight",
  "rows",
] as const;

/** One slot (or a group, which is laid out the same way), its elements cleaned. */
export const cleanSlot = (
  value: unknown,
  depth: number,
  cleanElement: (value: unknown, depth: number) => ReviewConceptElement
): ConceptSlot => {
  const slot = (value ?? {}) as Partial<ConceptSlot>;
  const align = oneOf(SLOT_ALIGNS, slot.align);
  const justify = oneOf(SLOT_JUSTIFIES, slot.justify);
  const layout = oneOf(SLOT_LAYOUTS, slot.layout);
  const elements = (Array.isArray(slot.elements) ? slot.elements : [])
    .slice(0, MAX_SLOT_ELEMENTS)
    .map((element) => cleanElement(element, depth + 1));
  const interactions =
    slot.interactions &&
    cleanInteractions(
      slot.interactions,
      new Set(everyElement(elements).map((el) => el.id))
    );
  const triggers =
    slot.stateful === true ? cleanTriggers(slot.triggers, elements.length) : [];
  return {
    ...cleanFlex(slot.flex),
    ...(interactions ? { interactions } : {}),
    ...(slot.stateful === true ? { stateful: true } : {}),
    ...(slot.stateful &&
    Number.isSafeInteger(slot.initialState) &&
    Number(slot.initialState) > 0
      ? { initialState: slot.initialState }
      : {}),
    ...(typeof slot.disclosureLabel === "string" && slot.disclosureLabel.trim()
      ? { disclosureLabel: slot.disclosureLabel.slice(0, 120) }
      : {}),
    ...(typeof slot.wrap === "boolean" ? { wrap: slot.wrap } : {}),
    ...(align ? { align } : {}),
    ...number("columns", slot.columns),
    ...withWidths(cleanColumnWidths(slot.columnWidths)),
    elements,
    ...(triggers.length ? { triggers } : {}),
    ...(slot.fill === true ? { fill: true } : {}),
    ...placesOf(slot),
    ...(slot.full === true ? { full: true } : {}),
    ...number("gap", slot.gap),
    ...(justify ? { justify } : {}),
    ...(layout ? { layout } : {}),
    ...number("paddingX", slot.paddingX),
    ...number("paddingY", slot.paddingY),
    ...(slot.clip === true ? { clip: true } : {}),
    ...SLOT_EXTRA_NUMBERS.reduce(
      (all, key) => Object.assign(all, number(key, slot[key])),
      {}
    ),
  };
};

/** Where a header's title and a section's slot sit, when set. */
const placesOf = (
  slot: Partial<ConceptSlot>
): Pick<ConceptSlot, "leadPlace" | "place"> => ({
  ...(slot.leadPlace === "below" || slot.leadPlace === "above"
    ? { leadPlace: slot.leadPlace }
    : {}),
  ...(slot.place === "before" || slot.place === "heading"
    ? { place: slot.place }
    : {}),
});

/**
 * How deep groups go: a group in a panel's slot can hold a group, and so on
 * a few levels, but not without end.
 */
export const MAX_GROUP_DEPTH = 4;

/**
 * An element with each element it holds, in its slots or its group, changed
 * by `map`. The one walk every pass over a concept's tree uses (styling,
 * copying, icons), so a new kind of holder is added here once.
 */
export const mapChildren = (
  element: ReviewConceptElement,
  map: (
    child: ReviewConceptElement,
    index: number,
    slot: ConceptSlotName | "group"
  ) => ReviewConceptElement
): ReviewConceptElement => ({
  ...element,
  ...(element.slots ? { slots: mapSlotElements(element.slots, map) } : {}),
  ...(element.group
    ? {
        group: {
          ...element.group,
          elements: element.group.elements.map((child, index) =>
            map(child, index, "group")
          ),
        },
      }
    : {}),
});

/**
 * A card's or panel's slots, each element cleaned one level deeper by the
 * cleaner passed in (cleanElement, which calls this — so it is passed rather
 * than imported).
 */
export const cleanSlots = (
  value: unknown,
  depth: number,
  cleanElement: (value: unknown, depth: number) => ReviewConceptElement
): ConceptSlots | undefined => {
  if (depth >= MAX_SLOT_DEPTH || !value || typeof value !== "object") {
    return undefined;
  }
  const raw = value as Record<string, Partial<ConceptSlot> | undefined>;
  const slots: ConceptSlots = {};
  for (const name of SLOT_NAMES) {
    const slot = raw[name];
    // A slot set up before anything is put in it keeps its layout.
    if (slot && typeof slot === "object") {
      slots[name] = cleanSlot(slot, depth, cleanElement);
    }
  }
  return Object.keys(slots).length > 0 ? slots : undefined;
};

/** Every slot's elements, each changed by `map`; the rest of each slot kept. */
export const mapSlotElements = (
  slots: ConceptSlots,
  map: (
    child: ReviewConceptElement,
    index: number,
    slot: ConceptSlotName
  ) => ReviewConceptElement
): ConceptSlots =>
  Object.fromEntries(
    Object.entries(slots).map(([name, slot]) => [
      name,
      slot
        ? {
            ...slot,
            elements: slot.elements.map((child, index) =>
              map(child, index, name as ConceptSlotName)
            ),
          }
        : slot,
    ])
  ) as ConceptSlots;

/** Every element in a list and in its slots, at any depth: for loading fonts. */
export const everyElement = (
  elements: ReviewConceptElement[]
): ReviewConceptElement[] =>
  elements.flatMap((element) => [
    element,
    ...everyElement([
      ...Object.values(element.slots ?? {}).flatMap(
        (slot) => slot?.elements ?? []
      ),
      ...(element.group?.elements ?? []),
    ]),
  ]);

/** Apply the directional glyph to existing kit controls while keeping their button styling. */
export function panelHandleElements(
  element: ReviewConceptElement
): ReviewConceptElement[] {
  return (element.slots?.hide?.elements ?? []).map((child) =>
    child.kind === "icon" || child.kind === "button"
      ? { ...child, ...PANEL_CHEVRON }
      : child
  );
}
