import { describe, expect, it } from "vitest";
import { paletteFor } from "../chosenColors";
import { fontReady } from "../generators/vectorType";
import { DEFAULT_PALETTE, defaultsOf } from "../tools";
import { brandLayoutsTool, fontName } from "./brandLayouts";
import { rolesOf } from "./layoutKit";
import { kitOf } from "./layoutTool";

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
    expect(rolesOf(palette, { theme: "dark" }, "#00ab8c").accent).toBe(
      "#00ab8c"
    );
  });

  it("is guessed again when the named one would vanish into the ground", () => {
    expect(rolesOf(palette, { theme: "dark" }, "#020402").accent).toBe(
      "#ff6a13"
    );
  });
});
