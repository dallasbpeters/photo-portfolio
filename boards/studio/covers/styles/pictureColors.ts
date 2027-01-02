import type { CoverColors } from "../../../../config/coverScene";

/**
 * A picture's own colors, dealt into a cover's four parts: the ground is what
 * runs  Measured here, at no cost.
 */

type Rgb = readonly [number, number, number];

interface Patch {
  color: Rgb;
  count: number;
}

const SIDE = 96;
/** Colors nearer than this are one color, as a print's grain or an edge. */
const SAME = 56;
/** Less of the picture than this is an edge or a speck, not a color of it. */
const LEAST = 0.004;

const apart = (a: Rgb, b: Rgb): number =>
  Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

const strength = ([r, g, b]: Rgb): number =>
  Math.max(r, g, b) - Math.min(r, g, b);

const hexOf = (color: Rgb): string =>
  `#${color.map((c) => Math.round(c).toString(16).padStart(2, "0")).join("")}`;

/** The colors in these pixels, most of it first, near ones taken together. */
const patchesIn = (pixels: readonly Rgb[]): Patch[] => {
  const bins = new Map<string, { count: number; sum: number[] }>();
  for (const [r, g, b] of pixels) {
    const key = [r, g, b].map((c) => Math.floor(c / 16)).join();
    const bin = bins.get(key) ?? { count: 0, sum: [0, 0, 0] };
    bin.count += 1;
    bin.sum = [r, g, b].map((c, i) => c + (bin.sum[i] ?? 0));
    bins.set(key, bin);
  }
  const found = [...bins.values()]
    .map(({ count, sum }): Patch => {
      const [r = 0, g = 0, b = 0] = sum.map((c) => c / count);
      return { color: [r, g, b], count };
    })
    .sort((a, b) => b.count - a.count);
  const patches: Patch[] = [];
  for (const patch of found) {
    const near = patches.find((p) => apart(p.color, patch.color) < SAME);
    if (near) {
      near.count += patch.count;
    } else {
      patches.push({ ...patch });
    }
  }
  return patches.sort((a, b) => b.count - a.count);
};

/** The four parts, or null for a picture of hardly more than one color. */
export const partsFrom = (
  pixels: readonly Rgb[],
  width: number
): CoverColors | null => {
  const height = Math.floor(pixels.length / width);
  const edge = pixels.filter((_, i) => {
    const x = i % width;
    const y = Math.floor(i / width);
    return x === 0 || y === 0 || x === width - 1 || y === height - 1;
  });
  const [ground] = patchesIn(edge);
  if (!ground) {
    return null;
  }
  const rest = patchesIn(pixels).filter(
    (p) =>
      p.count >= pixels.length * LEAST && apart(p.color, ground.color) >= SAME
  );
  const [main, ...others] = rest;
  if (!main) {
    return null;
  }
  const [accent = main] = [...others].sort(
    (a, b) => strength(b.color) - strength(a.color)
  );
  const second = others.find((p) => p !== accent) ?? accent;
  return {
    accent: hexOf(accent.color),
    ground: hexOf(ground.color),
    main: hexOf(main.color),
    second: hexOf(second.color),
  };
};

/** A file as a picture to draw, an SVG among them. */
const pictureOf = async (file: Blob): Promise<HTMLImageElement> => {
  const src = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = src;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(src);
  }
};

/** Null where the picture can't be measured: it is then only read. */
export const colorsOfPicture = async (
  url: string
): Promise<CoverColors | null> => {
  try {
    const res = await fetch(url, { mode: "cors" });
    const image = await pictureOf(await res.blob());
    const canvas = document.createElement("canvas");
    canvas.width = SIDE;
    canvas.height = SIDE;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) {
      return null;
    }
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, SIDE, SIDE);
    // Each dot as it is: smoothed, fine lines and their paper become one grey.
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(image, 0, 0, SIDE, SIDE);
    const { data } = ctx.getImageData(0, 0, SIDE, SIDE);
    const pixels = Array.from(
      { length: SIDE * SIDE },
      (_, i): Rgb => [
        data[i * 4] ?? 0,
        data[i * 4 + 1] ?? 0,
        data[i * 4 + 2] ?? 0,
      ]
    );
    return partsFrom(pixels, SIDE);
  } catch {
    return null;
  }
};
