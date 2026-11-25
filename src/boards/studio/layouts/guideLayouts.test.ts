import { describe, expect, it } from "vitest";
import { fontReady } from "../generators/vectorType";
import { defaultsOf } from "../tools";
import type { BrandCopy } from "./brandCopy";
import { GUIDE_LAYOUTS, guideLayoutsTool } from "./guideLayouts";
import { layoutFrame } from "./layoutFrame";

const COLOURS = [
  { name: "Primary", value: "#0048b0" },
  { name: "Accent", value: "#00c298" },
  { name: "Ink", value: "#d6d6d6" },
  { name: "Background", value: "#101010" },
  { name: "Signal", value: "#ff5a36" },
];

const brand: BrandCopy = {
  bodyFont: null,
  colours: COLOURS,
  cta: null,
  handle: "dallaspeters",
  headFont: null,
  headline: "Made, not designed.",
  headUpper: false,
  headWeight: null,
  logoOnDark: null,
  logoUrl: null,
  name: "dallaspeters.com",
  photoUrl: null,
  sentences: [],
  site: "dallaspeters.com",
  tagline: "Design and photographs",
  voice: "Plain words. Short sentences.",
};

const SHAPES = [
  { height: 1080, width: 1920 },
  { height: 1350, width: 1080 },
  { height: 1080, width: 1080 },
];

const parse = (svg: string) =>
  new DOMParser().parseFromString(svg, "image/svg+xml");

describe("brand guideline pages", () => {
  it("has a cover, logo, colour, type, voice, and left and right splits", () => {
    expect(GUIDE_LAYOUTS.map((l) => l.id)).toEqual([
      "guide-cover",
      "guide-logo",
      "guide-colour",
      "guide-type",
      "guide-voice",
      "guide-split-left",
      "guide-split-right",
      "guide-card",
      "guide-letterhead",
    ]);
    expect(guideLayoutsTool.group).toBe("Layouts");
  });

  it("fills the colour page with the kit's swatches: touching, square, to the edges", async () => {
    await fontReady("DM Sans", 800);
    await fontReady("DM Sans", 400);
    for (const size of SHAPES) {
      const v = {
        ...defaultsOf(guideLayoutsTool.params),
        layout: "guide-colour",
      };
      const ctx = {
        ...size,
        brand,
        image: null,
        palette: COLOURS.map((c) => c.value),
      };
      const doc = parse(guideLayoutsTool.render(v, ctx));
      const swatches = [...doc.querySelectorAll("rect")].filter((r) =>
        COLOURS.some((c) => c.value === r.getAttribute("fill"))
      );
      // The ground is one of the colours too; the swatches are the rest.
      const cells = swatches.filter((r) => Number(r.getAttribute("y")) > 0);
      expect(cells.length, `${size.width}`).toBe(COLOURS.length);
      for (const r of cells) {
        expect(r.hasAttribute("rx")).toBe(false);
      }
      const right = Math.max(
        ...cells.map(
          (r) => Number(r.getAttribute("x")) + Number(r.getAttribute("width"))
        )
      );
      const bottom = Math.max(
        ...cells.map(
          (r) => Number(r.getAttribute("y")) + Number(r.getAttribute("height"))
        )
      );
      const left = Math.min(...cells.map((r) => Number(r.getAttribute("x"))));
      expect(left).toBe(0);
      expect(Math.round(right)).toBe(size.width);
      expect(Math.round(bottom)).toBe(size.height);
      // No gap: the cells' area covers the grid (a hair of overlap allowed).
      const top = Math.min(...cells.map((r) => Number(r.getAttribute("y"))));
      const area = cells.reduce(
        (sum, r) =>
          sum +
          Number(r.getAttribute("width")) * Number(r.getAttribute("height")),
        0
      );
      expect(area).toBeGreaterThanOrEqual(size.width * (size.height - top) - 1);
    }
  });

  it("labels each swatch with its name and hex as editable text on a frame", async () => {
    await fontReady("DM Sans", 800);
    await fontReady("DM Sans", 400);
    const c = await layoutFrame({
      ctx: {
        brand,
        height: 1080,
        image: null,
        palette: COLOURS.map((x) => x.value),
        width: 1920,
      },
      pictureUrl: null,
      title: "Colour",
      tool: guideLayoutsTool,
      upload: () => Promise.resolve("https://blob.test/x.svg"),
      values: {
        ...defaultsOf(guideLayoutsTool.params),
        layout: "guide-colour",
      },
    });
    const bodies = c.items.filter((i) => i.kind === "text").map((i) => i.body);
    for (const { name, value } of COLOURS) {
      expect(bodies).toContain(name);
      expect(bodies.some((b) => b?.startsWith(value.toUpperCase()))).toBe(true);
    }
    const shapes = c.items.filter((i) => i.kind !== "text");
    expect(shapes.length).toBeGreaterThanOrEqual(COLOURS.length);
  });
});

describe("the cover's colour band", () => {
  const ctx = {
    brand,
    height: 1080,
    image: null,
    palette: COLOURS.map((c) => c.value),
    width: 1920,
  };
  const bands = (v: Record<string, unknown>) =>
    [
      ...parse(
        guideLayoutsTool.render(
          {
            ...defaultsOf(guideLayoutsTool.params),
            layout: "guide-cover",
            ...v,
          },
          ctx
        )
      ).querySelectorAll("rect"),
    ]
      .filter(
        (r) =>
          Number(r.getAttribute("width")) === 1920 ||
          Number(r.getAttribute("height")) === 1080
      )
      .filter(
        (r) =>
          !(
            Number(r.getAttribute("width")) === 1920 &&
            Number(r.getAttribute("height")) === 1080
          )
      );

  it("moves, thickens, recolours and hides with its settings", async () => {
    await fontReady("DM Sans", 800);
    await fontReady("DM Sans", 400);
    const [top] = bands({});
    expect(Number(top?.getAttribute("y"))).toBe(0);
    const [left] = bands({ coverBar: "left", coverBarSize: 4 });
    expect(Number(left?.getAttribute("height"))).toBe(1080);
    expect(Number(left?.getAttribute("width"))).toBeCloseTo(4 * 19.2, 0);
    const [coloured] = bands({ decorColour: "#ff00aa" });
    expect(coloured?.getAttribute("fill")).toBe("#ff00aa");
    expect(bands({ coverBar: "none" })).toHaveLength(0);
  });
});
