import { describe, expect, it } from "vitest";
import {
  colorsOf,
  paletteFor,
} from "../../../../src/boards/studio/chosenColors";
import { gradientTool } from "../../../../src/boards/studio/generators/gradient";
import { defaultsOf } from "../../../../src/boards/studio/tools";

const BRAND = ["#f55c3e", "#efe6d2", "#0a4212", "#0a1112"];

describe("picked colors", () => {
  it("start as the brand's first few, and become whatever is picked", () => {
    expect(colorsOf("", BRAND, 3)).toEqual(BRAND.slice(0, 3));
    expect(colorsOf("#112233,nope,#abc", BRAND, 3)).toEqual([
      "#112233",
      "#abc",
    ]);
  });

  it("are what the gradient is drawn with", () => {
    const values = {
      ...defaultsOf(gradientTool.params),
      colors: "#112233,#445566",
    };
    const palette = paletteFor(gradientTool.params, values, BRAND);
    const css = gradientTool.css?.(values, {
      height: 10,
      image: null,
      palette,
      width: 10,
    });
    expect(css).toBe("background: linear-gradient(135deg, #112233, #445566);");
  });
});
