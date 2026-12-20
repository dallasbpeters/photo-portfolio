import { afterEach, expect, it } from "vitest";
import { normalizeTheme, themeFontOf } from "../../../config/theme";
import { applyThemeFonts, themeFontStack } from "../../../src/theme/themeFonts";

/** Site fonts: the app's own, or any font the shared picker offers. */

const root = document.documentElement;
afterEach(() => {
  for (const name of ["--font-sans", "--font-serif", "--font-display"]) {
    root.style.removeProperty(name);
  }
});

it("takes an app font id or a picker ref, and nothing else", () => {
  expect(themeFontOf("inter")).toBe("inter");
  expect(themeFontOf("g:Space Grotesk")).toBe("g:Space Grotesk");
  expect(themeFontOf("Comic Sans")).toBeUndefined();
  expect(themeFontOf(4)).toBeUndefined();
});

it("keeps a picked font through the theme's cleaning", () => {
  const fallback = normalizeTheme(
    {},
    normalizeTheme(
      {},
      {
        accent: "#ffffff",
        background: "#000000",
        brandKitId: null,
        displayFont: "inter",
        foreground: "#ffffff",
        pinColors: {} as never,
        sansFont: "inter",
        serifFont: "cormorant-garamond",
      }
    )
  );
  const theme = normalizeTheme(
    { displayFont: "nope", sansFont: "g:Space Grotesk" },
    fallback
  );
  expect(theme.sansFont).toBe("g:Space Grotesk");
  expect(theme.displayFont).toBe("inter");
});

it("sets the page's font variables for a picked font", () => {
  applyThemeFonts({
    displayFont: "g:Archivo",
    sansFont: "g:Space Grotesk",
    serifFont: "cormorant-garamond",
  });
  expect(root.style.getPropertyValue("--font-sans")).toContain(
    '"Space Grotesk"'
  );
  expect(root.style.getPropertyValue("--font-display")).toContain('"Archivo"');
  expect(root.style.getPropertyValue("--font-serif")).toBe(
    themeFontStack("cormorant-garamond")
  );
});
