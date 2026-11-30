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
