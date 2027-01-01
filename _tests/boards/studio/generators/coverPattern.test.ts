import { expect, it } from "vitest";
import { coverPatternTool } from "../../../../boards/studio/generators/coverPattern";
import { PICTURE_TOOLS } from "../../../../boards/studio/StudioImagePick";
import { defaultsOf } from "../../../../boards/studio/tools";
import type { StudioValues } from "../../../../boards/studio/types";

const PALETTE = ["#0b41e0", "#00ab8c", "#e3c51f", "#2c312b", "#f7f7f2"];
const WIDE = { height: 1440, image: null, palette: PALETTE, width: 2560 };

const draw = (values: StudioValues) =>
  coverPatternTool.render(
    { ...defaultsOf(coverPatternTool.params), ...values },
    WIDE
  );

it("draws the same picture for the same arrangement, and another for another", () => {
  expect(draw({ seed: 7 })).toBe(draw({ seed: 7 }));
  expect(draw({ seed: 7 })).not.toBe(draw({ seed: 8 }));
});

it("lays the drawings on the ground chosen, in the brand's colors", () => {
  const ground = (svg: string) =>
    svg.split('<rect width="2560" height="1440" fill="')[1]?.slice(0, 7);
  expect(ground(draw({ seed: 1 }))).toBe("#2c312b");
  expect(ground(draw({ on: "main", seed: 1 }))).toBe("#0b41e0");
  expect(ground(draw({ on: "paper", seed: 1 }))).toBe("#f7f7f2");
});

it("leaves the ground bare with no drawings asked for", () => {
  expect(draw({ fill: 0, large: 0, seed: 1 })).not.toContain("<g transform");
});

it("isn't among the picture tools a client's area offers", () => {
  expect(PICTURE_TOOLS.map((t) => t.id)).not.toContain(coverPatternTool.id);
});
