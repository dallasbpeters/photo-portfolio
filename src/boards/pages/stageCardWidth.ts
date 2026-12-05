import { createContext } from "react";
import type { FramerValue } from "../../../config/framerComponent.js";
import type { Breakpoint } from "../../../config/pageRoute.js";
import { CARD_ALIGNS, CARD_WIDTH_KEYS } from "../../../config/stageHeader.js";

/**
 * The width the builder is editing. A Stage card's font Align, or its
 * Blocks across, changed in Phone or Tablet view is that width's own.
 */
export const CardWidth = createContext<Breakpoint>("desktop");

type Card = Record<string, FramerValue>;
type Align = (typeof CARD_ALIGNS)[number];
type Narrow = "phone" | "tablet";

/** The fields that are kept per width, and where each width's value goes. */
const AT_WIDTH: Record<string, "align" | "block"> = {
  sectionBlock: "block",
  sectionBodyFont: "align",
  sectionTitleFont: "align",
};

/** The fields the builder never shows: each width's own value of another. */
export const HIDDEN_CARD_KEYS = new Set<string>(
  Object.values(CARD_WIDTH_KEYS).flatMap((keys) => Object.values(keys))
);

const asObject = (value: FramerValue | undefined): Card =>
  value && typeof value === "object" && !Array.isArray(value) ? value : {};

const own = (card: Card, kind: "align" | "block", width: Narrow) => {
  const value = card[CARD_WIDTH_KEYS[kind][width]];
  return CARD_ALIGNS.includes(value as Align) && value !== "same"
    ? (value as Align)
    : null;
};

/** The card's own value at this width (a phone takes tablet's first). */
const valueAt = (
  card: Card,
  kind: "align" | "block",
  width: Breakpoint
): Align | null => {
  if (width === "desktop") {
    return null;
  }
  return width === "phone"
    ? (own(card, kind, "phone") ?? own(card, kind, "tablet"))
    : own(card, kind, "tablet");
};

/** A card's field as this width shows it. */
export const cardFieldAt = (
  card: Card,
  key: string,
  width: Breakpoint
): FramerValue | undefined => {
  const kind = AT_WIDTH[key];
  const value = kind ? valueAt(card, kind, width) : null;
  if (!value) {
    return card[key];
  }
  return kind === "block"
    ? value
    : { ...asObject(card[key]), textAlign: value };
};

/**
 * The card with one field changed at this width. In Phone or Tablet view a
 * font's Align, or Blocks across, goes to that width; desktop's stays.
 */
export const changeCardAt = (
  card: Card,
  key: string,
  value: FramerValue,
  width: Breakpoint
): Card => {
  const kind = AT_WIDTH[key];
  if (width === "desktop" || !kind) {
    return { ...card, [key]: value };
  }
  const target = CARD_WIDTH_KEYS[kind][width];
  if (kind === "block") {
    return { ...card, [target]: value };
  }
  const next = asObject(value);
  const was = asObject(cardFieldAt(card, key, width));
  if (next.textAlign === was.textAlign) {
    // Another font setting: it is shared, and desktop keeps its Align.
    const desktop = asObject(card[key]).textAlign;
    return { ...card, [key]: { ...next, textAlign: desktop ?? "inherit" } };
  }
  const align = CARD_ALIGNS.includes(next.textAlign as Align)
    ? (next.textAlign as Align)
    : "same";
  return { ...card, [target]: align };
};

/**
 * A card as one view draws it, for the builder: that width's alignment put
 * in desktop's place, and no per-width values left for the CSS to apply.
 */
export const cardAtView = (card: Card, view: Breakpoint): Card => {
  const next: Card = { ...card };
  for (const key of Object.keys(AT_WIDTH)) {
    const value = cardFieldAt(card, key, view);
    if (value !== undefined) {
      next[key] = value;
    }
  }
  for (const key of HIDDEN_CARD_KEYS) {
    delete next[key];
  }
  return next;
};
