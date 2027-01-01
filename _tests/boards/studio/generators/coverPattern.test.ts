import { expect, it } from "vitest";
import { coverPatternTool } from "../../../../boards/studio/generators/coverPattern";
import { COVER_TYPES } from "../../../../boards/studio/generators/coverTypes";
import { PICTURE_TOOLS } from "../../../../boards/studio/StudioImagePick";
import { defaultsOf } from "../../../../boards/studio/tools";
import type { StudioValues } from "../../../../boards/studio/types";

const PALETTE = ["#0b41e0", "#00ab8c", "#e3c51f", "#2c312b", "#f7f7f2"];
const OTHER = ["#1f6b3a", "#7a3ff2", "#f0922b", "#2a1230", "#fff6e6"];
const WIDE = { height: 1440, image: null, width: 2560 };
const TALL = { height: 1920, image: null, width: 1080 };
const HEX = /#[0-9a-f]{6}/gi;
const SOFT = /gradient|filter|<image|blur|NaN|undefined|Infinity/i;
const LEFT_OUT =
  /flask|beaker|pill|capsule|dish|slide|microscope|molecule|helix|cell|flower|petal|blob/i;

const TYPES = COVER_TYPES.map((type) => [type.name, type.id] as const);

const draw = (values: StudioValues, palette = PALETTE, size = WIDE) =>
  coverPatternTool.render(
    { ...defaultsOf(coverPatternTool.params), ...values },
    { ...size, palette }
  );

it("offers a full range of types, with no lab, flowers or blobs", () => {
  expect(new Set(TYPES.map(([, id]) => id)).size).toBe(29);
  for (const [name, id] of TYPES) {
    expect(`${name} ${id}`).not.toMatch(LEFT_OUT);
  }
});

it.each(TYPES)("%s: the same number, the same picture", (_, type) => {
  const first = draw({ seed: 7, type });
  expect(draw({ seed: 7, type })).toBe(first);
  const others = [8, 9, 10, 11].map((seed) => draw({ seed, type }));
  expect(others.some((other) => other !== first)).toBe(true);
});

it.each(TYPES)("%s: flat shapes, on every ground and size", (_, type) => {
  for (const on of ["ground", "main", "second", "paper"]) {
    for (const size of [WIDE, TALL]) {
      const svg = draw({ on, scale: 140, seed: 3, type }, PALETTE, size);
      expect(svg).toContain(`viewBox="0 0 ${size.width} ${size.height}"`);
      expect(svg).not.toMatch(SOFT);
      expect(new Set(svg.match(HEX)).size).toBeGreaterThan(1);
    }
  }
});

it.each(TYPES)("%s: takes another brand's colors", (_, type) => {
  const mine = new Set(draw({ seed: 3, type }).toLowerCase().match(HEX));
  const theirs = draw({ seed: 3, type }, OTHER).toLowerCase().match(HEX) ?? [];
  expect(theirs.filter((color) => mine.has(color))).toEqual([]);
  expect(theirs).toContain("#2a1230");
});

it("lays the pattern on the ground chosen", () => {
  const first = (values: StudioValues) =>
    draw({ seed: 1, type: "stripes", ...values })
      .match(HEX)?.[0]
      ?.toLowerCase();
  expect(first({})).toBe("#2c312b");
  expect(first({ on: "main" })).toBe("#0b41e0");
  expect(first({ on: "paper" })).toBe("#f7f7f2");
});

it("still opens patterns made before there were types", () => {
  const old = { across: 8, fill: 65, large: 4, seed: 5, type: null };
  expect(draw({ ...old, drawings: "plain" })).toBe(
    draw({ seed: 5, type: "shapes" })
  );
  expect(draw({ ...old, drawings: "research" })).toBe(
    draw({ seed: 5, type: "stacks" })
  );
});

it("isn't among the picture tools a client's area offers", () => {
  expect(PICTURE_TOOLS.map((t) => t.id)).not.toContain(coverPatternTool.id);
});
