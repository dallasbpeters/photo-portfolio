import { describe, expect, it } from "vitest";
import { fontReady } from "../generators/vectorType";
import { DEFAULT_PALETTE, defaultsOf } from "../tools";
import { BRAND_LAYOUTS, brandLayoutsTool } from "./brandLayouts";
import { contrast, rolesFor, wrapLines } from "./layoutKit";
import { SOCIAL_LAYOUTS, socialLayoutsTool } from "./socialLayouts";

const parse = (svg: string) =>
  new DOMParser().parseFromString(svg, "image/svg+xml");

const SIZES = [
  { height: 1080, width: 1080 },
  { height: 1920, width: 1080 },
  { height: 396, width: 1584 },
];

describe("layout colours", () => {
  it("never sets the text in a colour that can't be read on its ground", () => {
    for (const theme of ["light", "dark", "brand"]) {
      const c = rolesFor(DEFAULT_PALETTE, theme);
      expect(contrast(c.ink, c.ground)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(c.accent, c.ground)).toBeGreaterThanOrEqual(2);
    }
  });

  it("takes picked colours in the order given", () => {
    const c = rolesFor(["#111111", "#eeeeee", "#ff0000"], "picked");
    expect([c.ground, c.ink, c.accent]).toEqual([
      "#111111",
      "#eeeeee",
      "#ff0000",
    ]);
  });
});

describe("wrapLines", () => {
  it("breaks at the width and keeps the line breaks it was given", () => {
    const measure = (t: string) => t.length;
    expect(wrapLines(measure, "aa bb cc\ndd", 5)).toEqual([
      "aa bb",
      "cc",
      "dd",
    ]);
  });
});

describe("layout tools", () => {
  const cases = [
    { layouts: SOCIAL_LAYOUTS, tool: socialLayoutsTool },
    { layouts: BRAND_LAYOUTS, tool: brandLayoutsTool },
  ];

  it("draws every layout as valid SVG at every shape, with its words in", async () => {
    await fontReady("DM Sans", 800);
    await fontReady("DM Sans", 400);
    for (const { layouts, tool } of cases) {
      for (const layout of layouts) {
        for (const size of SIZES) {
          const look = tool.looks?.find((l) => l.name === layout.label);
          const values = { ...defaultsOf(tool.params), ...look?.values };
          const ctx = { ...size, image: null, palette: DEFAULT_PALETTE };
          const svg = tool.render(values, ctx);
          const doc = parse(svg);
          expect(doc.querySelector("parsererror"), layout.id).toBeNull();
          expect(doc.documentElement.getAttribute("width")).toBe(
            String(size.width)
          );
          // The headline is set as outlines, so there is a path for it.
          expect(
            doc.querySelectorAll("path").length,
            layout.id
          ).toBeGreaterThan(0);
          expect(tool.render(values, ctx), layout.id).toBe(svg);
        }
      }
    }
  });

  it("lists under Layouts, one look per layout", () => {
    for (const { layouts, tool } of cases) {
      expect(tool.group).toBe("Layouts");
      expect(tool.looks?.map((l) => l.values.layout)).toEqual(
        layouts.map((l) => l.id)
      );
    }
  });
});
