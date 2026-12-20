import { type CopyRole, isCopyRole } from "../../../../config/copyRoles.js";
import {
  mapPalettePaints,
  parsePaletteToken,
} from "../../../../config/paletteBinding.js";
import type { BoardItem } from "../../../types";

/**
 * What a frame made from a layout carries beyond its look (layoutFrame.ts):
 * each text layer labelled with its job (config/copyRoles.ts), so the Brand
 * panel's writer fills it with the right words; and every color that is
 * one of the brand's linked to that color (a palette token), so changing
 * the brand's palette changes the frame.
 */

const SPACES = /\s+/g;
const norm = (text: string) => text.replace(SPACES, " ").trim().toLowerCase();

/** The job of a text the layout set: the line whose words it shows. */
export const roleOfText = (
  text: string,
  words: Partial<Record<string, string>>
): CopyRole | null => {
  const said = norm(text);
  if (!said) {
    return null;
  }
  const lines = Object.entries(words).filter(
    (entry): entry is [CopyRole, string] =>
      isCopyRole(entry[0]) && Boolean(entry[1]?.trim())
  );
  // The whole line, else the line it is part of (a headline set in pieces).
  const whole = lines.find(([, w]) => norm(w) === said);
  if (whole) {
    return whole[0];
  }
  return lines.find(([, w]) => norm(w).includes(said))?.[0] ?? null;
};

/** Each text layer labelled with its job, where one can be told. */
export const withCopyRoles = (
  items: BoardItem[],
  words: Partial<Record<string, string>>
): BoardItem[] =>
  items.map((item) => {
    if (item.kind !== "text") {
      return item;
    }
    const role = roleOfText(item.body ?? "", words);
    return role
      ? { ...item, config: { ...(item.config ?? {}), copyRole: role } }
      : item;
  });

const HEX6 = /^#[\da-f]{6}/i;

/**
 * Every color that is one of the brand's, linked to it: the brand's
 * swatches, each with its token (ActiveBrand paletteSwatches).
 */
export const withPaletteLinks = (
  items: BoardItem[],
  swatches: { color: string; token?: string }[]
): BoardItem[] => {
  const tokens = new Map<string, string>();
  for (const s of swatches) {
    if (s.token) {
      tokens.set(s.color.toLowerCase().slice(0, 7), s.token);
    }
  }
  if (tokens.size === 0) {
    return items;
  }
  return mapPalettePaints(items, (value) => {
    if (parsePaletteToken(value) || !HEX6.test(value)) {
      return value;
    }
    const hex = value.toLowerCase();
    const token = tokens.get(hex.slice(0, 7));
    // A color with its own see-through (#rrggbbaa) stays as it is.
    return token && hex.length === 7 ? token : value;
  });
};
