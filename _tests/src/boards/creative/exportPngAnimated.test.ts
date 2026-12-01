import { expect, it } from "vitest";
import { CLOUD_SPRITES } from "../../../../scripts/viaskai-logo/clouds.mjs";
import { buildReveal } from "../../../../scripts/viaskai-logo/reveal.mjs";
import { loadImage } from "../../../../src/boards/creative/exportPng";

/** A "[via]skai" stand-in: two brackets and seven letters, as blocks. */
const LOGO = `<svg viewBox="0 0 568 151">${[
  '<path d="M4,2h56v147h-56z" fill="#00ab8c"/>',
  '<path d="M202,2h56v147h-56z" fill="#00ab8c"/>',
  ...[32, 118, 144, 276, 340, 438, 522].map(
    (x) => `<path d="M${x},40h40v80h-40z" fill="#020402"/>`
  ),
].join("")}</svg>`;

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
  const svg = buildReveal(LOGO, CLOUD_SPRITES);
  // Named as an .svg after the #, so it is read as the SVG file it is.
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  const img = await loadImage(`${url}#viaskai-reveal.svg`);
  expect(inkOf(img)).toBeGreaterThan(0.1);
});
