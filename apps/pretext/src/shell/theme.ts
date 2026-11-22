import { useSyncExternalStore } from "react";

export type Theme = "light" | "dark";

const KEY = "pretext-theme";
const listeners = new Set<() => void>();

const stored = (): Theme => {
  try {
    return window.localStorage.getItem(KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
};

/** Puts the theme on the page; dark is the kit's tokens redrawn for night. */
export function applyTheme(theme: Theme = stored()) {
  document.documentElement.dataset.theme = theme;
}

export function setTheme(theme: Theme) {
  try {
    window.localStorage.setItem(KEY, theme);
  } catch {
    // Storage unavailable: the choice lasts for this page only.
  }
  applyTheme(theme);
  for (const listener of listeners) {
    listener();
  }
}

/** The current theme, re-read when it changes. */
export function useTheme(): Theme {
  return useSyncExternalStore(
    (onChange) => {
      listeners.add(onChange);
      return () => listeners.delete(onChange);
    },
    () => (document.documentElement.dataset.theme === "dark" ? "dark" : "light")
  );
}
