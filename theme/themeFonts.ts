import { parseFontRef } from "../config/fontRef";
import type { ResolvedSiteSettings } from "../config/siteSettings";
import { typographyVars } from "../config/siteType";
import { type FontId, findFont, type SiteTheme } from "../config/theme";
import { loadFont } from "./fonts";
import { loadFontRef } from "./remoteFonts";

/**
 * A site's three fonts onto the page: --font-sans, --font-serif and
 * --font-display, which every font-sans / font-serif / font-display reads,
 * each loaded. A font is the app's own (by id) or any font the picker
 * offers (a font ref), so both are handled here, once.
 */

const GENERIC = {
  "--font-display": "ui-sans-serif, system-ui, sans-serif",
  "--font-sans": "ui-sans-serif, system-ui, sans-serif",
  "--font-serif": "ui-serif, Georgia, serif",
} as const;

const NEXT_LOCAL_FONTS: Partial<Record<FontId, string>> = {
  "cormorant-garamond": "var(--next-font-cormorant-garamond)",
  inter: "var(--next-font-inter)",
};

const nextFontStack = (value: string): string | undefined => {
  if (
    typeof document === "undefined" ||
    !document.documentElement.hasAttribute("data-next-fonts")
  ) {
    return undefined;
  }
  const id = value as FontId;
  return NEXT_LOCAL_FONTS[id];
};

/** The CSS stack for a site font, or null when it is neither kind. */
export const themeFontStack = (
  value: string,
  generic: string = GENERIC["--font-sans"]
): string | null => {
  const nextStack = nextFontStack(value);
  if (nextStack) {
    return nextStack;
  }
  const own = findFont(value);
  if (own) {
    return own.stack;
  }
  const ref = parseFontRef(value);
  return ref ? `"${ref.family}", ${generic}` : null;
};

const loadThemeFont = (value: string): void => {
  if (nextFontStack(value)) {
    return;
  }
  if (findFont(value)) {
    void loadFont(value as FontId);
  } else {
    loadFontRef(value);
  }
};

export const applyThemeFonts = (
  theme: Pick<SiteTheme, "displayFont" | "sansFont" | "serifFont">
): void => {
  const root = document.documentElement;
  const slots = [
    ["--font-sans", theme.sansFont],
    ["--font-serif", theme.serifFont],
    // Titles fall back to the sans when theirs is unknown.
    ["--font-display", theme.displayFont || theme.sansFont],
  ] as const;
  for (const [name, value] of slots) {
    const stack =
      themeFontStack(value, GENERIC[name]) ??
      (name === "--font-display"
        ? themeFontStack(theme.sansFont, GENERIC[name])
        : null);
    if (stack) {
      root.style.setProperty(name, stack);
    }
    loadThemeFont(value);
  }
};

/**
 * The fonts as the site will show them once saved: the theme's, then the
 * brand kit's headline and body faces over them where the kit has them,
 * as SiteSettingsProvider applies them.
 */
export const previewThemeFonts = (
  theme: Pick<SiteTheme, "displayFont" | "sansFont" | "serifFont">,
  typography: ResolvedSiteSettings["typography"]
): void => {
  applyThemeFonts(theme);
  const vars: Record<string, string> = typography
    ? typographyVars(typography)
    : {};
  for (const name of ["--font-display", "--font-sans"]) {
    const value = vars[name];
    if (value) {
      document.documentElement.style.setProperty(name, value);
    }
  }
};
