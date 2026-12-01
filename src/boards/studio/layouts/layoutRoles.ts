import type { StudioValues } from "../types";
import { contrast, luminance, mixed, saturation } from "./colorMath";

/**
 * The brand's colors sorted into the jobs a layout has for them: ground,
 * text and accent, with the kit's named colors first (split from layoutKit.ts).
 */

export interface Roles {
  accent: string;
  /** A color picked for one part, over the role it would take. */
  button?: string;
  buttonInk?: string;
  decor?: string;
  ground: string;
  head?: string;
  ink: string;
  kicker?: string;
  /** The ink, quietened: captions, handles, rules. */
  muted: string;
  text?: string;
}

/** A color `rgb` can read: #rgb, #rrggbb or #rrggbbaa. */
const HEX_COLOR = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
export const PAPER = "#f6f4ef";
export const INK = "#0e1014";
/** The colors a kit names for a job (brandCopy.ts): they beat any guess. */
export interface NamedRoles {
  accent?: string | null;
  background?: string | null;
  ink?: string | null;
}

/** Below this an accent is too faint against its ground to carry anything. */
const ACCENT_FLOOR = 2;

const accentOn = (ground: string, palette: string[], fallback: string) =>
  [...palette]
    .filter((c) => contrast(c, ground) >= ACCENT_FLOOR)
    .sort((a, b) => saturation(b) - saturation(a))[0] ?? fallback;

const withMuted = (r: Omit<Roles, "muted">): Roles => ({
  ...r,
  muted: mixed(r.ink, r.ground, 0.38),
});

/**
 * The palette sorted into ground, text and accent for a theme.
 *
 * A brand's first three colors, taken in order, so often put coral type on
 * a blue ground that "auto" has to mean reading the colors, not counting
 * them: the ground is chosen, the text is whatever reads hardest against it,
 * and the accent is the most colorful one that still shows.
 */
export const rolesFor = (
  palette: string[],
  theme: string,
  named?: NamedRoles | null
): Roles => {
  const colors = palette.filter((c) => HEX_COLOR.test(c));
  if (theme === "picked" && colors.length >= 2) {
    const [ground = PAPER, ink = INK, accent = ink] = colors;
    return withMuted({ accent, ground, ink });
  }
  const byLight = [...colors].sort((a, b) => luminance(b) - luminance(a));
  const [lightest] = byLight;
  const darkest = byLight.at(-1);
  // The kit's own Background and Ink come first, so a page sits on the
  // brand's paper, not merely its lightest color.
  const ownLight =
    named?.background &&
    HEX_COLOR.test(named.background) &&
    luminance(named.background) > 0.5
      ? named.background
      : undefined;
  const ownDark =
    named?.ink && HEX_COLOR.test(named.ink) && luminance(named.ink) < 0.15
      ? named.ink
      : undefined;
  const light =
    ownLight ?? (lightest && luminance(lightest) > 0.7 ? lightest : PAPER);
  const dark =
    ownDark ?? (darkest && luminance(darkest) < 0.06 ? darkest : INK);
  if (theme === "dark") {
    return withMuted({
      accent: accentOn(dark, colors, light),
      ground: dark,
      ink: light,
    });
  }
  if (theme === "brand") {
    const ground =
      [...colors].sort((a, b) => saturation(b) - saturation(a))[0] ?? dark;
    const ink =
      contrast(light, ground) >= contrast(dark, ground) ? light : dark;
    const rest = colors.filter((c) => c !== ground);
    return withMuted({ accent: accentOn(ground, rest, ink), ground, ink });
  }
  return withMuted({
    accent: accentOn(light, colors, dark),
    ground: light,
    ink: dark,
  });
};

/**
 * The theme's roles, before any part's own color is put over them. The
 * brand's named accent (its kit says which color is the accent) is the
 * accent wherever it shows on the ground; only then is one guessed.
 */
const themeRoles = (
  palette: string[],
  v: StudioValues,
  brand?: NamedRoles | null
): Roles => {
  const brandAccent = brand?.accent;
  if (v.theme === "picked") {
    return rolesFor(
      [
        String(v.groundColor || PAPER),
        String(v.inkColor || INK),
        String(v.accentColor || INK),
      ],
      "picked"
    );
  }
  const roles = rolesFor(palette, String(v.theme || "light"), brand);
  const named =
    brandAccent &&
    HEX_COLOR.test(brandAccent) &&
    brandAccent.toLowerCase() !== roles.ground.toLowerCase() &&
    contrast(brandAccent, roles.ground) >= ACCENT_FLOOR;
  return named ? { ...roles, accent: brandAccent } : roles;
};

/** Each part's own color setting, and the role it starts from. */
export const PART_COLORS = [
  { key: "bgColor", label: "Background", role: "ground" },
  { key: "headColor", label: "Headline", role: "head" },
  { key: "kickerColor", label: "Small line", role: "kicker" },
  { key: "bodyColor", label: "Body text", role: "text" },
  { key: "buttonColor", label: "Button", role: "button" },
  { key: "buttonInkColor", label: "Button text", role: "buttonInk" },
  { key: "decorColor", label: "Decoration and quote marks", role: "decor" },
] as const;

const HEX = /^#[\da-f]{6}(?:[\da-f]{2})?$/i;

/** The roles for a layout: its theme, with any part's own color put over. */
/** Contrast for body type to read (WCAG AA). */
const READABLE = 4.5;

export const rolesOf = (
  palette: string[],
  v: StudioValues,
  brand?: NamedRoles | null
): Roles => {
  const roles = themeRoles(palette, v, brand);
  const own = (key: string) => {
    const value = v[key];
    return typeof value === "string" && HEX.test(value) ? value : undefined;
  };
  const ground = own("bgColor") ?? roles.ground;
  // A Background picked against the theme (black on a light theme) would
  // leave its ink unreadable: the ink becomes whichever reads on it.
  const ink =
    contrast(roles.ink, ground) >= READABLE
      ? roles.ink
      : [roles.ink, roles.ground, "#ffffff", "#0b0b0b"].reduce((a, b) =>
          contrast(b, ground) > contrast(a, ground) ? b : a
        );
  const parts: Partial<Roles> = {};
  for (const { key, role } of PART_COLORS) {
    const value = own(key);
    if (value && role !== "ground") {
      parts[role] = value;
    }
  }
  return {
    ...roles,
    ...parts,
    ground,
    ink,
    // The quiet ink is mixed toward whatever the ground now is.
    muted: mixed(ink, ground, 0.38),
  };
};
