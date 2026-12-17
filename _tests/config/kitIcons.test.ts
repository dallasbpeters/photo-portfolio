import { describe, expect, it } from "vitest";
import { cleanKitIcons, kitIconSvg } from "../../config/kitIcons.js";

const set = {
  cap: "square",
  grid: 24,
  icons: [
    {
      accent: [1],
      group: "Features",
      name: "search",
      parts: [
        { attrs: { d: "m21 21-4.34-4.34" }, tag: "path" },
        { attrs: { cx: "11", cy: "11", r: "8" }, tag: "circle" },
      ],
      use: "Literature search",
    },
  ],
  join: "miter",
  label: "Square-cut line",
  rules: "One accent per icon.",
  stroke: 1.75,
};

describe("cleanKitIcons", () => {
  it("keeps a well-formed set as given", () => {
    const clean = cleanKitIcons(set);
    expect(clean?.icons).toHaveLength(1);
    expect(clean?.cap).toBe("square");
    expect(clean?.icons[0]?.accent).toEqual([1]);
  });

  it("drops shapes that could carry a url or script", () => {
    const clean = cleanKitIcons({
      icons: [
        {
          name: "bad",
          parts: [
            { attrs: { d: "url(javascript:alert(1))" }, tag: "path" },
            { attrs: { onload: "alert(1)" }, tag: "circle" },
            { attrs: { d: "M1 1h2" }, tag: "script" },
          ],
        },
      ],
    });
    expect(clean).toBeNull();
  });

  it("drops accents that point past the parts and repeated names", () => {
    const clean = cleanKitIcons({
      ...set,
      icons: [{ ...set.icons[0], accent: [1, 5, -1] }, set.icons[0]],
    });
    expect(clean?.icons).toHaveLength(1);
    expect(clean?.icons[0]?.accent).toEqual([1]);
  });

  it("is none for nothing", () => {
    expect(cleanKitIcons(null)).toBeNull();
    expect(cleanKitIcons({ icons: [] })).toBeNull();
  });
});

describe("kitIconSvg", () => {
  it("draws the accent parts in the accent color", () => {
    const clean = cleanKitIcons(set);
    const icon = clean?.icons[0];
    if (!(clean && icon)) {
      throw new Error("no icon");
    }
    const svg = kitIconSvg(clean, icon, "currentColor", "#00ab8c");
    expect(svg).toContain('stroke-linecap="square"');
    expect(svg).toContain('<circle cx="11" cy="11" r="8" stroke="#00ab8c"');
    expect(svg).toContain('<path d="m21 21-4.34-4.34" stroke="currentColor"');
  });

  it("draws at the grid's size unless given another", () => {
    const clean = cleanKitIcons(set);
    const icon = clean?.icons[0];
    if (!(clean && icon)) {
      throw new Error("no icon");
    }
    expect(kitIconSvg(clean, icon)).toContain('width="24" height="24"');
    const big = kitIconSvg(clean, icon, "#111111", "#00ab8c", 120);
    expect(big).toContain('width="120" height="120" viewBox="0 0 24 24"');
  });
});
