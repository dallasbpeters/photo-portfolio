import { describe, expect, it } from "vitest";
import { partsFrom } from "../../../../../boards/studio/covers/styles/pictureColors";

type Rgb = [number, number, number];
const PAPER: Rgb = [240, 236, 224];
const BLUE: Rgb = [16, 64, 224];
const MINT: Rgb = [0, 176, 144];
const YELLOW: Rgb = [240, 208, 32];
const SIDE = 20;

/** Paper, with a block of each color on it. */
const picture = (blocks: [Rgb, number, number][]): Rgb[] =>
  Array.from({ length: SIDE * SIDE }, (_, i) => {
    const row = Math.floor(i / SIDE);
    const column = i % SIDE;
    const inside = column > 1 && column < SIDE - 2;
    const found = blocks.find(([, from, to]) => row >= from && row < to);
    return inside && found ? found[0] : PAPER;
  });

describe("a picture's own colors", () => {
  it("takes the ground from the edges, and the rest by how much there is", () => {
    const parts = partsFrom(
      picture([
        [BLUE, 2, 9],
        [MINT, 10, 14],
        [YELLOW, 16, 17],
      ]),
      SIDE
    );
    expect(parts).toEqual({
      accent: "#f0d020",
      ground: "#f0ece0",
      main: "#1040e0",
      second: "#00b090",
    });
  });

  it("takes near colors as one", () => {
    const grain = picture([[BLUE, 2, 12]]).map(([r, g, b], i): Rgb => [
      r + (i % 3) * 5,
      g,
      b,
    ]);
    const parts = partsFrom(grain, SIDE);
    expect(parts?.second).toBe(parts?.main);
  });

  it("has none for one plain color", () => {
    expect(partsFrom(picture([]), SIDE)).toBeNull();
  });
});
