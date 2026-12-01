import { afterEach, describe, expect, it } from "vitest";
import type { PaletteEntry } from "../../../../config/brandKit.js";
import { contrastRatio } from "../../../../config/theme.js";
import {
  guideColors,
  guideTheme,
  readableOn,
} from "../../../../src/components/brandGuide/guideTheme";
import "../../../../src/pages/docShell.css";
import "../../../../src/components/brandGuide/BrandGuide.css";

const entry = (role: string, value: string, name = role): PaletteEntry => ({
  name,
  role,
  value,
});

const OKLCH = /^oklch\(/;

afterEach(() => {
  document.body.replaceChildren();
});

describe("brand guide theme", () => {
  it("writes the kit's colors as OKLCH", () => {
    const theme = guideTheme([
      entry("background", "#faf8f4"),
      entry("ink", "#020402"),
    ]) as Record<string, string>;
    expect(theme["--guide-bg"]).toMatch(OKLCH);
    expect(theme["--guide-ink"]).toMatch(OKLCH);
  });

  it("honours a dark background and explicit ink instead of sorting their lightness", () => {
    expect(
      guideColors([
        entry("background", "#182437"),
        entry("text", "#eee5cc"),
        entry("neutral", "#ffffff"),
        entry("neutral", "#000000"),
      ])
    ).toMatchObject({
      "--guide-bg": "#182437",
      "--guide-ink": "#eee5cc",
    });
  });

  it("gives roles priority over names and normalizes compound roles", () => {
    expect(
      guideColors([
        entry("", "#ffffff", "Background"),
        entry("background", "#182437", "Navy"),
        entry("button-background", "#d9eb63"),
        entry("button_text", "#182437"),
      ])
    ).toMatchObject({
      "--guide-bg": "#182437",
      "--guide-button": "#d9eb63",
      "--guide-button-ink": "#182437",
    });
  });

  it("keeps empty and single-color kits readable", () => {
    for (const palette of [[], [entry("neutral", "#cccccc")]]) {
      const theme = guideColors(palette);
      expect(
        contrastRatio(theme["--guide-bg"], theme["--guide-ink"])
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(theme["--guide-button"], theme["--guide-button-ink"])
      ).toBeGreaterThanOrEqual(4.5);
    }
    expect(readableOn("#182437", ["#eee5cc"])).toBe("#eee5cc");
  });

  it("applies kit colors to the actual document and buttons and updates with the kit", () => {
    const root = document.createElement("div");
    root.className = "doc-shell guide";
    const button = document.createElement("button");
    button.className = "doc-shell__action";
    root.append(button);
    document.body.append(root);
    const probe = document.createElement("span");
    document.body.append(probe);
    // What the browser makes of a color, to compare OKLCH with OKLCH.
    const seen = (hex: string) => {
      const [, value] =
        Object.entries(guideTheme([entry("background", hex)])).find(
          ([key]) => key === "--guide-bg"
        ) ?? [];
      probe.style.color = String(value);
      return getComputedStyle(probe).color;
    };
    const apply = (palette: PaletteEntry[]) => {
      for (const [key, value] of Object.entries(guideTheme(palette))) {
        root.style.setProperty(key, String(value));
      }
    };
    apply([
      entry("background", "#182437"),
      entry("ink", "#eee5cc"),
      entry("button", "#d9eb63"),
      entry("button text", "#182437"),
    ]);
    expect(getComputedStyle(root).backgroundColor).toBe(seen("#182437"));
    expect(getComputedStyle(root).color).toBe(seen("#eee5cc"));
    expect(getComputedStyle(button).backgroundColor).toBe(seen("#d9eb63"));
    expect(getComputedStyle(button).color).toBe(seen("#182437"));
    button.style.transition = "none";
    apply([
      entry("background", "#eee5cc"),
      entry("ink", "#182437"),
      entry("button", "#182437"),
    ]);
    expect(getComputedStyle(root).backgroundColor).toBe(seen("#eee5cc"));
    expect(getComputedStyle(button).backgroundColor).toBe(seen("#182437"));
  });
});
