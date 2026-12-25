import { afterEach, describe, expect, it } from "vitest";
import { THEME_BEFORE_PAINT, THEME_KEY } from "../../theme/theme";

/** Runs the head script the way the page does, as plain script text. */
const runHeadScript = () => new Function(THEME_BEFORE_PAINT)();

afterEach(() => {
  localStorage.removeItem(THEME_KEY);
  document.documentElement.classList.remove("dark");
});

describe("THEME_BEFORE_PAINT", () => {
  it("paints a saved dark theme dark before React runs", () => {
    localStorage.setItem(THEME_KEY, "dark");
    runHeadScript();
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });

  it("leaves a saved light theme light", () => {
    document.documentElement.classList.add("dark");
    localStorage.setItem(THEME_KEY, "light");
    runHeadScript();
    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });
});
