import { describe, expect, it } from "vitest";
import { type Pixels, shade } from "../../../boards/canvas/mockupShade";

/** A 2×1 template: the left pixel is the card, the right is the table. */
const W = 2;
const H = 1;

const fill = (rgb: [number, number, number][]): Uint8ClampedArray =>
  new Uint8ClampedArray(rgb.flatMap(([r, g, b]) => [r, g, b, 255]));

/** One-pixel cover of one color. */
const cover = (rgb: [number, number, number]): Pixels => ({
  data: new Uint8ClampedArray([...rgb, 255]),
  height: 1,
  width: 1,
});

const template = (exact: boolean, design: [number, number, number]) =>
  shade(
    {
      // The photo's haze on the card, and the table beside it.
      a: fill([
        [17, 17, 17],
        [120, 110, 100],
      ]),
      // The photo's light on the card: 84% of the design gets through.
      b: fill([
        [215, 215, 215],
        [0, 0, 0],
      ]),
      back: null,
      books: null,
      covers: [cover(design)],
      exact,
      spine: null,
      spineColor: [255, 255, 255],
      // The card pixel maps to the middle of the cover.
      uv: fill([
        [128, 128, 136],
        [0, 0, 0],
      ]),
    },
    W,
    H
  );

describe("shade", () => {
  it("shows the design's own colors where the card is lit as usual", () => {
    const out = template(true, [0, 60, 52]);
    expect([...out.slice(0, 3)]).toEqual([0, 60, 52]);
    const white = template(true, [255, 255, 255]);
    expect([...white.slice(0, 3)]).toEqual([255, 255, 255]);
  });

  it("keeps the photograph beside the card", () => {
    const out = template(true, [0, 60, 52]);
    expect([...out.slice(4, 7)]).toEqual([120, 110, 100]);
  });

  it("dims and hazes the design without exact colors", () => {
    const out = template(false, [255, 255, 255]);
    // 17 + 215: the grey a white card turned before.
    expect(out[0]).toBe(232);
  });
});
