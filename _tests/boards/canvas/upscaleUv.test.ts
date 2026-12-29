import { describe, expect, it } from "vitest";
import { upscaleUv } from "../../../boards/canvas/mockupShade";

/** One pixel of a design map, coded as uv.png codes it. */
const code = (u: number, v: number) => {
  const a = Math.round(u * 4095);
  const b = Math.round(v * 4095);
  return [
    Math.floor(a / 16),
    Math.floor(b / 16),
    (a % 16) * 16 + (b % 16),
    255,
  ];
};
const read = (d: Uint8ClampedArray, p: number) => [
  (d[p] * 16 + Math.floor(d[p + 2] / 16)) / 4095,
  (d[p + 1] * 16 + (d[p + 2] % 16)) / 4095,
];

describe("upscaleUv", () => {
  it("draws a map at twice its size, smooth between its pixels", () => {
    const map = {
      data: new Uint8ClampedArray([...code(0.1, 0.5), ...code(0.9, 0.5)]),
      height: 1,
      width: 2,
    };
    const big = upscaleUv(map, 2);
    expect(big.width).toBe(4);
    expect(big.height).toBe(2);
    const us = [0, 1, 2, 3].map((x) => read(big.data, x * 4)[0]);
    expect(us[0]).toBeCloseTo(0.1, 2);
    expect(us[1]).toBeCloseTo(0.3, 2);
    expect(us[2]).toBeCloseTo(0.7, 2);
    expect(us[3]).toBeCloseTo(0.9, 2);
  });

  it("keeps the edge of the design sharp", () => {
    const map = {
      data: new Uint8ClampedArray([...code(0.5, 0.5), 0, 0, 0, 255]),
      height: 1,
      width: 2,
    };
    const big = upscaleUv(map, 2);
    // Off the design stays black: no half-mixed pixel at the edge.
    expect([...big.data.slice(8, 11)]).toEqual([0, 0, 0]);
    expect(read(big.data, 0)[0]).toBeCloseTo(0.5, 2);
  });
});
