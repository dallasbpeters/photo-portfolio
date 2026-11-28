import { HEX, MAX_PALETTE, type PaletteEntry } from "./brandKit.js";

/**
 * The colors in a pasted stylesheet.
 *
 * Written because a brand's colors almost always already exist as CSS
 * somewhere — a tokens file, a theme block, a component's variables — and
 * retyping six hex codes into six fields is how one of them ends up wrong.
 *
 * Custom properties are read as *named* entries, because the name is the useful
 * half: `--brand-ink: #101a2b` knows both what the color is and what it is
 * for, which is exactly the pair a palette entry holds. Bare hexes elsewhere in
 * the snippet are taken too, unnamed, since a snippet is as likely to be a
 * fragment of a rule as a token block.
 *
 * Duplicates collapse on value, keeping the first name seen: a token file
 * usually states a color once and then aliases it, and the alias is the less
 * descriptive name.
 */
const CSS_CUSTOM_PROPERTY = /--([\w-]+)\s*:\s*(#[0-9a-fA-F]{3,8})\b/g;
const CSS_BARE_HEX = /#[0-9a-fA-F]{6}\b/g;

/** `#abc` and `#abcd` mean the same color as their doubled form. */
const expandHex = (hex: string): string | null => {
  const body = hex.slice(1).toLowerCase();
  if (body.length === 3 || body.length === 4) {
    const rgb = body
      .slice(0, 3)
      .split("")
      .map((ch) => ch + ch)
      .join("");
    return `#${rgb}`;
  }
  if (body.length === 6 || body.length === 8) {
    return `#${body.slice(0, 6)}`;
  }
  return null;
};

export const paletteFromCss = (css: string): PaletteEntry[] => {
  const seen = new Map<string, PaletteEntry>();
  const add = (value: string | null, name: string) => {
    if (!(value && HEX.test(value)) || seen.has(value)) {
      return;
    }
    seen.set(value, { name, role: "", value });
  };
  for (const match of css.matchAll(CSS_CUSTOM_PROPERTY)) {
    add(expandHex(match[2] ?? ""), match[1] ?? "");
  }
  for (const match of css.matchAll(CSS_BARE_HEX)) {
    add(expandHex(match[0]), "");
  }
  return [...seen.values()].slice(0, MAX_PALETTE);
};
