import { expect, it } from "vitest";
import { loadImage } from "../../../../src/boards/creative/exportPng";

/** Share of the picture with ink on it, over white. */
const inkOf = (img: HTMLImageElement): number => {
  const canvas = document.createElement("canvas");
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("no 2d context");
  }
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, img.width, img.height);
  ctx.drawImage(img, 0, 0);
  const d = ctx.getImageData(0, 0, img.width, img.height).data;
  let ink = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i] < 200) {
      ink += 1;
    }
  }
  return ink / (d.length / 4);
};

it("draws a logo that reveals itself as it ends, not as it starts", async () => {
  // The viaskai logo starts hidden and draws itself in over four seconds:
  // drawn as it starts, every export and mockup of it came out empty.
  const img = await loadImage("/brand/viaskai-reveal.svg");
  expect(inkOf(img)).toBeGreaterThan(0.1);
});
