import { describe, expect, it } from "vitest";
import { maskCanvas } from "../../editor/erase";

const pixel = (canvas: HTMLCanvasElement, x: number, y: number) =>
  Array.from(canvas.getContext("2d")?.getImageData(x, y, 1, 1).data ?? []);

describe("maskCanvas", () => {
  it("is black, with the brush marks in white at the picture's own size", () => {
    const mask = maskCanvas(
      [{ points: [{ x: 0.5, y: 0.5 }], width: 0.2 }],
      200,
      100
    );
    expect([mask.width, mask.height]).toEqual([200, 100]);
    expect(pixel(mask, 100, 50)).toEqual([255, 255, 255, 255]);
    expect(pixel(mask, 5, 5)).toEqual([0, 0, 0, 255]);
  });

  it("draws a dragged mark along its whole line", () => {
    const mask = maskCanvas(
      [
        {
          points: [
            { x: 0.1, y: 0.5 },
            { x: 0.9, y: 0.5 },
          ],
          width: 0.05,
        },
      ],
      100,
      100
    );
    expect(pixel(mask, 50, 50)).toEqual([255, 255, 255, 255]);
    expect(pixel(mask, 50, 10)).toEqual([0, 0, 0, 255]);
  });
});
