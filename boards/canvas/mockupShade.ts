/**
 * The per-pixel half of a baked mockup (mockupTemplate.ts): the cover looked
 * up through the UV map and lit by the template's shading. No DOM here, so
 * the server draws print mockups with the very same math
 * (api/_lib/printMockupRender.ts).
 */

/** RGBA pixels: an ImageData, or the same read by sharp. */
export interface Pixels {
  data: Uint8ClampedArray;
  height: number;
  width: number;
}

export const hexToRgb = (hex: string): [number, number, number] => {
  const raw = hex.trim().replace("#", "");
  const full =
    raw.length === 3
      ? raw
          .split("")
          .map((c) => c + c)
          .join("")
      : raw;
  const channel = (at: number) => Number.parseInt(full.slice(at, at + 2), 16);
  const rgb: [number, number, number] = [channel(0), channel(2), channel(4)];
  return full.length === 6 && rgb.every(Number.isFinite) ? rgb : [41, 51, 65];
};

/** One bilinear sample from an ImageData at (u, v) in 0..1. */
const sample = (
  img: Pixels,
  u: number,
  v: number,
  out: [number, number, number]
): void => {
  const sw = img.width;
  const sh = img.height;
  const S = img.data;
  const x = u * (sw - 1);
  const y = v * (sh - 1);
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const x1 = x0 + 1 < sw ? x0 + 1 : x0;
  const y1 = y0 + 1 < sh ? y0 + 1 : y0;
  const fx = x - x0;
  const fy = y - y0;
  const i00 = (y0 * sw + x0) * 4;
  const i10 = (y0 * sw + x1) * 4;
  const i01 = (y1 * sw + x0) * 4;
  const i11 = (y1 * sw + x1) * 4;
  const w00 = (1 - fx) * (1 - fy);
  const w10 = fx * (1 - fy);
  const w01 = (1 - fx) * fy;
  const w11 = fx * fy;
  out[0] = S[i00] * w00 + S[i10] * w10 + S[i01] * w01 + S[i11] * w11;
  out[1] =
    S[i00 + 1] * w00 + S[i10 + 1] * w10 + S[i01 + 1] * w01 + S[i11 + 1] * w11;
  out[2] =
    S[i00 + 2] * w00 + S[i10 + 2] * w10 + S[i01 + 2] * w01 + S[i11 + 2] * w11;
};

/** u and v out of the UV map's pixel at byte offset p, or null when outside. */
const uvAt = (U: Uint8ClampedArray, p: number): [number, number] | null => {
  const r = U[p];
  const g = U[p + 1];
  const b = U[p + 2];
  if (r === 0 && g === 0 && b === 0) {
    return null;
  }
  // Twelve bits an axis: the high eight in R (or G), the low four shared in B.
  return [(r * 16 + Math.floor(b / 16)) / 4095, (g * 16 + (b % 16)) / 4095];
};

/**
 * A design map (uv.png) at `factor` times its size, smooth. The map is
 * coded (uvAt), so it can't be resized as a picture: each new pixel is
 * the mix of the four it falls between, read and coded again. At an edge,
 * where one of the four is off the design, the nearest one is taken.
 */
export const upscaleUv = (map: Pixels, factor: number): Pixels => {
  const { width: w, height: h, data: U } = map;
  const width = Math.round(w * factor);
  const height = Math.round(h * factor);
  const O = new Uint8ClampedArray(width * height * 4);
  const at = (x: number, y: number) => (y * w + x) * 4;
  for (let y = 0; y < height; y += 1) {
    const sy = Math.min(h - 1, Math.max(0, (y + 0.5) / factor - 0.5));
    const y0 = Math.floor(sy);
    const y1 = Math.min(h - 1, y0 + 1);
    const fy = sy - y0;
    for (let x = 0; x < width; x += 1) {
      const sx = Math.min(w - 1, Math.max(0, (x + 0.5) / factor - 0.5));
      const x0 = Math.floor(sx);
      const x1 = Math.min(w - 1, x0 + 1);
      const fx = sx - x0;
      const o = (y * width + x) * 4;
      O[o + 3] = 255;
      const a = uvAt(U, at(x0, y0));
      const b = uvAt(U, at(x1, y0));
      const c = uvAt(U, at(x0, y1));
      const d = uvAt(U, at(x1, y1));
      let uv: [number, number] | null;
      if (a && b && c && d) {
        const top = (i: 0 | 1) => a[i] * (1 - fx) + b[i] * fx;
        const low = (i: 0 | 1) => c[i] * (1 - fx) + d[i] * fx;
        uv = [top(0) * (1 - fy) + low(0) * fy, top(1) * (1 - fy) + low(1) * fy];
      } else {
        const near = at(Math.round(sx), Math.round(sy));
        uv = uvAt(U, near);
      }
      if (!uv) {
        continue;
      }
      const u = Math.max(1, Math.round(uv[0] * 4095));
      const v = Math.round(uv[1] * 4095);
      // The same twelve bits an axis that uvAt reads.
      O[o] = Math.floor(u / 16);
      O[o + 1] = Math.floor(v / 16);
      O[o + 2] = (u % 16) * 16 + (v % 16);
    }
  }
  return { data: O, height, width };
};

/** The three channels of one pixel, as a scratch value passed around. */
export type Rgb = [number, number, number];

/** What one render needs per pixel, gathered once so the loop stays flat. */
export interface Shading {
  /** The photograph with the covers black. */
  a: Uint8ClampedArray;
  /** How much of the cover's color reaches each pixel. */
  b: Uint8ClampedArray;
  /** The back cover's shading and map, where the template shows one. */
  back: {
    k: Uint8ClampedArray;
    uvb: Uint8ClampedArray;
    src: Pixels | null;
  } | null;
  /** Which book each pixel belongs to, for a template of several. */
  books: Uint8ClampedArray | null;
  /** The covers, in book order. */
  covers: Pixels[];
  /**
   * True colors: where the card is lit as it mostly is, the design shows
   * its own colors. Without it the photo's light (about 85%) dims whites to
   * grey and its haze lifts darks, so a print looks washed out. Shadows and
   * glare are kept: only the card's usual light is taken out.
   */
  exact?: boolean;
  /** The spine strip's shading, where the template has one. */
  spine: Uint8ClampedArray | null;
  spineColor: Rgb;
  uv: Uint8ClampedArray;
}

/** Adds `shade · color / white` for one pixel into `into`. */
const addLit = (
  into: Rgb,
  lit: Uint8ClampedArray,
  p: number,
  color: Rgb,
  white: Rgb = PLAIN_WHITE
): void => {
  into[0] += (lit[p] * color[0]) / white[0];
  into[1] += (lit[p + 1] * color[1]) / white[1];
  into[2] += (lit[p + 2] * color[2]) / white[2];
};

const PLAIN_WHITE: Rgb = [255, 255, 255];
const NO_HAZE: Rgb = [0, 0, 0];

/**
 * A card's usual light: the mean shading and the mean haze (the photograph
 * where the card is black) over the pixels the card covers.
 */
interface Level {
  haze: Rgb;
  white: Rgb;
}

const PLAIN: Level = { haze: NO_HAZE, white: PLAIN_WHITE };

const levelOf = (
  map: Uint8ClampedArray,
  lit: Uint8ClampedArray,
  ambient: Uint8ClampedArray
): Level => {
  const white: Rgb = [0, 0, 0];
  const haze: Rgb = [0, 0, 0];
  let n = 0;
  for (let p = 0; p < map.length; p += 4) {
    if (map[p] || map[p + 1] || map[p + 2]) {
      for (let c = 0; c < 3; c += 1) {
        white[c] += lit[p + c];
        haze[c] += ambient[p + c];
      }
      n += 1;
    }
  }
  if (n === 0) {
    return PLAIN;
  }
  return {
    haze: haze.map((v) => v / n) as Rgb,
    // A card so dark it reads as unlit keeps the plain math.
    white: white.map((v) => Math.max(v / n, 32)) as Rgb,
  };
};

/** Takes the card's usual haze off pixel p, keeping glare above it. */
const dehaze = (into: Rgb, haze: Rgb): void => {
  into[0] = Math.max(0, into[0] - haze[0]);
  into[1] = Math.max(0, into[1] - haze[1]);
  into[2] = Math.max(0, into[2] - haze[2]);
};

/** The cover's contribution to pixel p, if the pixel is on a cover. */
const addCover = (
  into: Rgb,
  s: Shading,
  p: number,
  px: Rgb,
  level: Level
): void => {
  const uv = uvAt(s.uv, p);
  if (!uv) {
    return;
  }
  const which = s.books ? s.books[p] : 0;
  const cover =
    which > 1 ? s.covers[(which - 1) % s.covers.length] : s.covers[0];
  sample(cover, uv[0], uv[1], px);
  dehaze(into, level.haze);
  addLit(into, s.b, p, px, level.white);
};

/** The back cover's contribution: the wrap's back panel, or the spine color. */
const addBack = (
  into: Rgb,
  s: Shading,
  p: number,
  px: Rgb,
  level: Level
): void => {
  if (!s.back) {
    return;
  }
  const uvb = uvAt(s.back.uvb, p);
  if (!uvb) {
    return;
  }
  if (s.back.src) {
    sample(s.back.src, uvb[0], uvb[1], px);
    dehaze(into, level.haze);
    addLit(into, s.back.k, p, px, level.white);
  } else {
    addLit(into, s.back.k, p, s.spineColor);
  }
};

/** Every pixel of the template, shaded, as the full-size picture. */
export const shade = (
  s: Shading,
  width: number,
  height: number
): Uint8ClampedArray => {
  const O = new Uint8ClampedArray(width * height * 4);
  const px: Rgb = [0, 0, 0];
  const into: Rgb = [0, 0, 0];
  const front = s.exact ? levelOf(s.uv, s.b, s.a) : PLAIN;
  const back =
    s.exact && s.back?.src ? levelOf(s.back.uvb, s.back.k, s.a) : PLAIN;
  for (let p = 0; p < O.length; p += 4) {
    into[0] = s.a[p];
    into[1] = s.a[p + 1];
    into[2] = s.a[p + 2];
    if (s.spine) {
      addLit(into, s.spine, p, s.spineColor);
    }
    addCover(into, s, p, px, front);
    addBack(into, s, p, px, back);
    O[p] = Math.min(255, into[0]);
    O[p + 1] = Math.min(255, into[1]);
    O[p + 2] = Math.min(255, into[2]);
    O[p + 3] = 255;
  }
  return O;
};
