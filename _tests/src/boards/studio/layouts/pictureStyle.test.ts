import { describe, expect, it } from "vitest";
import { kitOf } from "../../../../../src/boards/studio/layouts/layoutTool";
import { socialLayoutsTool } from "../../../../../src/boards/studio/layouts/socialLayouts";
import {
  DEFAULT_PALETTE,
  defaultsOf,
} from "../../../../../src/boards/studio/tools";

/** A rect with rounded corners, stroked in the picked border color. */
const ROUNDED_RED_EDGE = /<rect [^>]*rx="[1-9]\d*(\.\d)?"[^>]*stroke="#ff0000"/;
const W = 1000;
const ctx = { height: W, image: null, palette: DEFAULT_PALETTE, width: W };
const base = { ...defaultsOf(socialLayoutsTool.params), layout: "split" };

describe("Style settings", () => {
  it("scales the margin with the padding", () => {
    const { m } = kitOf(base, ctx);
    expect(kitOf({ ...base, padding: 50 }, ctx).m).toBeCloseTo(m / 2);
    expect(kitOf({ ...base, padding: 0 }, ctx).m).toBe(0);
  });

  it("rounds and borders the photographs", () => {
    const plain = socialLayoutsTool.render(base, ctx);
    expect(plain).not.toContain('fill="none" stroke="#ff0000"');
    const dressed = socialLayoutsTool.render(
      { ...base, picBorder: 20, picBorderColor: "#ff0000", picCorners: 10 },
      ctx
    );
    // A 2-unit border (u = 10), in the color picked, with rounded corners.
    expect(dressed).toContain('stroke="#ff0000" stroke-width="20"');
    expect(dressed).toMatch(ROUNDED_RED_EDGE);
  });
});
