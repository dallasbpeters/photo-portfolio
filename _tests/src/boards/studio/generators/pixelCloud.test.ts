import { expect, it } from "vitest";
import {
  levelsFor,
  pixelCloudTool,
} from "../../../../../src/boards/studio/generators/pixelCloud";
import { defaultsOf } from "../../../../../src/boards/studio/tools";

const PALETTE = ["#2b46d6", "#8489ff", "#d3f39c", "#faf8f1"];
const SQUARE = /M([\d.]+) ([\d.]+)h([\d.]+)v([\d.]+)/g;

const render = (width: number, height: number, extra = {}) =>
  pixelCloudTool.render(
    { ...defaultsOf(pixelCloudTool.params), seed: 11, ...extra },
    { height, image: null, palette: PALETTE, width }
  );

const squaresIn = (svg: string) =>
  [...svg.matchAll(SQUARE)].map((m) => m.slice(1).map(Number));

it("draws one path of squares per color, every square inside the picture", () => {
  for (const [width, height] of [
    [1920, 1080],
    [760, 1080],
    [1080, 1080],
  ] as const) {
    const svg = render(width, height);
    expect(svg.match(/<path /g)?.length ?? 0).toBeLessThanOrEqual(
      PALETTE.length
    );
    const squares = squaresIn(svg);
    expect(squares.length).toBeGreaterThan(0);
    for (const [x = 0, y = 0, w = 0, h = 0] of squares) {
      expect(x + w).toBeLessThanOrEqual(width + 0.01);
      expect(y + h).toBeLessThanOrEqual(height + 0.01);
    }
  }
});

it("puts more of the cloud on the side it rises from", () => {
  const width = 1200;
  const halves = (from: string) => {
    let left = 0;
    let right = 0;
    for (const [x = 0] of squaresIn(render(width, 600, { from }))) {
      if (x < width / 2) {
        left += 1;
      } else {
        right += 1;
      }
    }
    return { left, right };
  };
  const fromRight = halves("right");
  expect(fromRight.right).toBeGreaterThan(fromRight.left);
  const fromLeft = halves("left");
  expect(fromLeft.left).toBeGreaterThan(fromLeft.right);
});

it("draws more squares as the amount goes up", () => {
  const few = squaresIn(render(800, 800, { amount: 20 })).length;
  const many = squaresIn(render(800, 800, { amount: 80 })).length;
  expect(many).toBeGreaterThan(few);
});

it("spaces the color levels evenly, lowest first", () => {
  const levels = levelsFor(4, 50);
  expect(levels).toHaveLength(4);
  for (let i = 1; i < levels.length; i += 1) {
    expect(levels[i]).toBeGreaterThan(levels[i - 1] ?? 0);
  }
  expect(levelsFor(1, 50)).toHaveLength(1);
});

it("leaves the background clear unless asked to fill it", () => {
  expect(render(400, 300)).not.toContain("<rect");
  expect(render(400, 300, { bg: "#faf8f1", fill: true })).toContain("<rect");
});
