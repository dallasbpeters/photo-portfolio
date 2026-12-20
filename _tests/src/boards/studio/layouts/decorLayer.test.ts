import { describe, expect, it } from "vitest";
import {
  decor,
  decorLayer,
} from "../../../../../src/boards/studio/layouts/decor";

const box = {
  accent: "#ff0000",
  ground: "#ffffff",
  H: 1000,
  ink: "#000000",
  m: 70,
  u: 10,
  W: 1000,
};

describe("decoration settings", () => {
  it("leaves the decoration as drawn at the starting settings", () => {
    const layer = decorLayer({ decor: "blob" }, box);
    expect(layer).toContain(decor("blob", box));
    expect(layer).toContain('opacity="1"');
    expect(layer).toContain("scale(1 1)");
  });

  it("sizes, moves, turns, flips and fades it", () => {
    const layer = decorLayer(
      {
        decor: "corner",
        decorFlip: "x",
        decorOpacity: 40,
        decorRotate: 90,
        decorSize: 200,
        decorX: -10,
      },
      box
    );
    expect(layer).toContain("translate(400 500) rotate(90) scale(-2 2)");
    expect(layer).toContain('opacity="0.4"');
  });

  it("packs dots closer with more density", () => {
    const count = (svg: string) => (svg.match(/h0\.01/g) ?? []).length;
    const plain = count(decorLayer({ decor: "dots" }, box));
    const dense = count(decorLayer({ decor: "dots", decorDensity: 200 }, box));
    expect(dense).toBeGreaterThan(plain * 3);
  });

  it("draws a grid finer than the old 300% limit", () => {
    const count = (svg: string) => (svg.match(/M/g) ?? []).length;
    const at300 = count(decorLayer({ decor: "grid", decorDensity: 300 }, box));
    const at1000 = count(
      decorLayer({ decor: "grid", decorDensity: 1000 }, box)
    );
    expect(at1000).toBeGreaterThan(at300 * 3);
  });

  it("keeps a very dense dot pattern to a size that opens", () => {
    const count = (svg: string) => (svg.match(/h0\.01/g) ?? []).length;
    const big = { ...box, H: 3300, W: 2550 };
    const dots = count(decorLayer({ decor: "dots", decorDensity: 2000 }, big));
    expect(dots).toBeLessThanOrEqual(62_000);
  });

  it("draws the grid's lines in a picked color, else its own tint", () => {
    const plain = decorLayer({ decor: "grid" }, box);
    expect(plain).not.toContain("#123456");
    expect(
      decorLayer({ decor: "grid", decorLineColor: "#123456" }, box)
    ).toContain('stroke="#123456"');
    expect(
      decorLayer({ decor: "dots", decorLineColor: "#123456" }, box)
    ).toContain('stroke="#123456"');
    expect(decorLayer({ decor: "grid", decorLineColor: "nope" }, box)).toBe(
      plain
    );
  });

  it("draws nothing for no decoration", () => {
    expect(decorLayer({ decor: "none" }, box)).toBe("");
  });
});

describe("decoration placement", () => {
  it("puts the circle and the arc in the corner asked", () => {
    expect(decorLayer({ decor: "blob", decorCorner: "bl" }, box)).toContain(
      'cx="80" cy="880"'
    );
    expect(decorLayer({ decor: "arc", decorCorner: "tl" }, box)).toContain(
      'cx="0" cy="0"'
    );
  });

  it("draws the dot grid only in its area, placed", () => {
    const layer = decorLayer(
      { decor: "grid", decorAreaW: 50, decorPlace: "right" },
      box
    );
    expect(layer).toContain("M500 125H1000");
    expect(layer).not.toContain("M0 125");
  });

  it("thickens the side bar on the side asked", () => {
    expect(
      decorLayer({ decor: "bar", decorSide: "top", decorWeight: 200 }, box)
    ).toContain('width="1000" height="48"');
  });
});
