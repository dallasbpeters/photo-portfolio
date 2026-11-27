import { describe, expect, it } from "vitest";
import { defaultsOf } from "../tools";
import { renderPicked } from "./renderPicked";
import { socialLayoutsTool } from "./socialLayouts";

const BRAND = ["#f55c3e", "#efe6d2", "#0a4212", "#0a1112"];
/** The layout's own picked colors: not the background's. */
const LAYOUT = "#ff00ff,#00ffff";
const SAVED = "#112233,#445566";
const AT = { h: 200, w: 200 };
const from = { brand: null, brandPalette: BRAND, self: "social-layouts" };

describe("a picked Studio picture under a layout", () => {
  it("is drawn in its own saved colors", () => {
    const svg = renderPicked("gradient", { colors: SAVED }, AT, from) ?? "";
    expect(svg).toContain("#112233");
    expect(svg).toContain("#445566");
  });

  it("reads colors saved under the old spelling", () => {
    const svg = renderPicked("gradient", { colours: SAVED }, AT, from) ?? "";
    expect(svg).toContain("#112233");
  });

  it("is not drawn in the layout's colors inside a social layout", () => {
    const cardBg = JSON.stringify({
      tool: "gradient",
      values: { colors: SAVED },
    });
    const values = {
      ...defaultsOf(socialLayoutsTool.params),
      cardBg,
      colors: LAYOUT,
    };
    const svg = socialLayoutsTool.render(values, {
      height: 400,
      image: null,
      palette: LAYOUT.split(","),
      renderTool: (id, picked, at) => renderPicked(id, picked, at, from),
      width: 400,
    });
    expect(svg).toContain("#112233");
    expect(svg).toContain("#445566");
  });

  it("never draws the layout inside itself", () => {
    expect(renderPicked("social-layouts", {}, AT, from)).toBeNull();
  });
});
