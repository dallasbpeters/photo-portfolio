import { describe, expect, it } from "vitest";
import { paletteFor } from "../../../../../src/boards/studio/chosenColors";
import { fontReady } from "../../../../../src/boards/studio/generators/vectorType";
import {
  brandLayoutsTool,
  fontName,
} from "../../../../../src/boards/studio/layouts/brandLayouts";
import { colorBlock } from "../../../../../src/boards/studio/layouts/colorBlock";
import { rolesOf } from "../../../../../src/boards/studio/layouts/layoutRoles";
import { kitOf } from "../../../../../src/boards/studio/layouts/layoutTool";
import {
  DEFAULT_PALETTE,
  defaultsOf,
} from "../../../../../src/boards/studio/tools";

const W = 1080;
const H = 1350;
const NINE = [
  "#08009d",
  "#00ab8c",
  "#006733",
  "#020402",
  "#2c312b",
  "#636861",
  "#ff0000",
  "#00ff00",
  "#0000ff",
];

const ctx = { height: H, image: null, palette: DEFAULT_PALETTE, width: W };
const values = {
  ...defaultsOf(brandLayoutsTool.params),
  layout: "brand-board",
  swatches: NINE.join(","),
};

describe("brand board", () => {
  it("shows every picked color as a band the width of the sheet", async () => {
    await fontReady("DM Sans", 800);
    await fontReady("DM Sans", 400);
    const svg = brandLayoutsTool.render(values, ctx);
    const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
    const bands = [...doc.querySelectorAll("rect")].filter(
      (r) =>
        r.getAttribute("width") === String(W) &&
        NINE.includes(r.getAttribute("fill") ?? "")
    );
    expect(bands.map((r) => r.getAttribute("fill"))).toEqual(NINE);
  });

  it("keeps drawing with the brand's palette when colors are picked to show", () => {
    expect(paletteFor(brandLayoutsTool.params, values, DEFAULT_PALETTE)).toBe(
      DEFAULT_PALETTE
    );
  });

  it("names the brand's own face when none is picked", () => {
    const brand = {
      bodyFont: "g:Plus Jakarta Sans",
      headFont: "g:Fraunces",
      sentences: [],
    };
    const k = kitOf(
      { ...values, bodyFont: "", headFont: "" },
      { ...ctx, brand: brand as never }
    );
    expect(fontName(k, "head")).toBe("Fraunces");
    expect(fontName(k, "body")).toBe("Plus Jakarta Sans");
  });
});

describe("accent", () => {
  const palette = ["#faf7f2", "#020402", "#00ab8c", "#ff6a13"];

  it("is the brand's named accent, not the most colorful one", () => {
    expect(rolesOf(palette, { theme: "dark" }).accent).toBe("#ff6a13");
    expect(
      rolesOf(palette, { theme: "dark" }, { accent: "#00ab8c" }).accent
    ).toBe("#00ab8c");
  });

  it("is guessed again when the named one would vanish into the ground", () => {
    expect(
      rolesOf(palette, { theme: "dark" }, { accent: "#020402" }).accent
    ).toBe("#ff6a13");
  });
});

describe("named background and ink", () => {
  const palette = ["#ffffff", "#faf8f4", "#020402", "#1335c5"];
  const brand = { background: "#faf8f4", ink: "#020402" };

  it("puts a light page on the kit's Background, not its whitest color", () => {
    expect(rolesOf(palette, { theme: "light" }).ground).toBe("#ffffff");
    expect(rolesOf(palette, { theme: "light" }, brand).ground).toBe("#faf8f4");
  });

  it("sets a dark page's text in the kit's Background", () => {
    const r = rolesOf(palette, { theme: "dark" }, brand);
    expect(r.ground).toBe("#020402");
    expect(r.ink).toBe("#faf8f4");
  });
});

describe("color layout", () => {
  const SIDE = 1000;
  const colors = ["#08009d", "#00ab8c", "#006733", "#636861"];
  const k = (extra: Record<string, string | number>) =>
    kitOf(
      { ...values, swatches: colors.join(","), ...extra },
      { height: SIDE, image: null, palette: DEFAULT_PALETTE, width: SIDE }
    );
  const box = { h: 400, w: SIDE, x: 0, y: 600 };
  const fills = (svg: string) =>
    new DOMParser()
      .parseFromString(
        `<svg xmlns="http://www.w3.org/2000/svg">${svg}</svg>`,
        "image/svg+xml"
      )
      .querySelectorAll("rect");

  it("lays the colors out as rows, columns or a grid of the asked width", () => {
    const heights = (svg: string) =>
      [...fills(svg)].map((r) => Math.round(Number(r.getAttribute("height"))));
    expect(
      heights(colorBlock(k({ colorLayout: "rows" }), box, "grid"))
    ).toEqual([101, 101, 101, 100]);
    expect(
      heights(colorBlock(k({ colorLayout: "columns" }), box, "rows"))
    ).toEqual([400, 400, 400, 400]);
    expect(
      heights(
        colorBlock(k({ colorColumns: 2, colorLayout: "grid" }), box, "rows")
      )
    ).toEqual([201, 201, 200, 200]);
  });

  it("draws no outline around a swatch", () => {
    const svg = colorBlock(k({ colorLabels: "none" }), box, "rows");
    expect(svg).not.toContain('fill="none"');
  });
});
