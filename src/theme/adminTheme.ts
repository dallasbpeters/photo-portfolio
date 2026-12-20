import { applyTheme, storedTheme } from "./theme";

/**
 * Light or dark for the admin and the client area, apart from the site's own
 * theme and from the board editor's switch (theme.ts).
 *
 * These pages take their ground from the site's theme, which comes from the
 * database and is written on <html>. Nothing chosen here leaves that as it
 * is; a choice against the site's tone is drawn by src/styles/adminTheme.css,
 * from an attribute on <html> that is there only while one of these pages is.
 */
export type AdminTone = "dark" | "light";

export const ADMIN_THEME_KEY = "admin-theme";

const HALF = 0.5;
const CHANNEL_MAX = 255;

export const storedAdminTone = (): AdminTone | null => {
  const saved = localStorage.getItem(ADMIN_THEME_KEY);
  return saved === "dark" || saved === "light" ? saved : null;
};

/**
 * Whether a CSS color reads as dark. Drawn on one pixel and read back, so
 * every form the theme editor can store (hex, oklch, a name) is understood.
 */
export const toneOf = (color: string): AdminTone => {
  const context = document
    .createElement("canvas")
    .getContext("2d", { willReadFrequently: true });
  if (!context) {
    return "dark";
  }
  // A color the canvas can't read leaves this, the ground these pages had.
  context.fillStyle = "#000";
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  const [red, green, blue] = context.getImageData(0, 0, 1, 1).data;
  const light = (0.2126 * red + 0.7152 * green + 0.0722 * blue) / CHANNEL_MAX;
  return light < HALF ? "dark" : "light";
};

/** Draws the pages in `tone`; null gives them back to the site's theme. */
export const applyAdminTone = (tone: AdminTone | null): void => {
  const root = document.documentElement;
  if (tone === null) {
    delete root.dataset.adminTheme;
    applyTheme(storedTheme());
    return;
  }
  root.dataset.adminTheme = tone;
  // Menus and dialogs are drawn outside the page, from this class.
  root.classList.toggle("dark", tone === "dark");
};
