import { rng } from "../rng";

/**
 * Smooth noise you can ask for at any point, 0 to 1: a seeded lattice of
 * random values, eased between, in a few octaves. For tools that need the
 * value somewhere other than a grid of cells (cellField.ts `clouds` fills a
 * grid): contour lines, and points pushed about by a warp.
 */

const SIZE = 256;
const smooth = (t: number) => t * t * (3 - 2 * t);

const lattice = (seed: number) => {
  const rand = rng(seed);
  const values = Float32Array.from({ length: SIZE * SIZE }, rand);
  return (x: number, y: number) =>
    values[
      (((y % SIZE) + SIZE) % SIZE) * SIZE + (((x % SIZE) + SIZE) % SIZE)
    ] ?? 0;
};

/** One octave: value noise, eased between whole-number lattice points. */
const octave = (at: (x: number, y: number) => number, x: number, y: number) => {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const tx = smooth(x - x0);
  const ty = smooth(y - y0);
  const top = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * tx;
  const bottom = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * tx;
  return top + (bottom - top) * ty;
};

/**
 * Noise over the plane. `scale` is the size of the largest features in the
 * units you pass (pixels, say); `octaves` adds finer detail on top.
 */
export const noise2 = (seed: number, scale: number, octaves = 3) => {
  const at = lattice(seed);
  const size = Math.max(1e-6, scale);
  return (x: number, y: number): number => {
    let amp = 1;
    let total = 0;
    let sum = 0;
    for (let o = 0; o < octaves; o += 1) {
      const f = 2 ** o / size;
      // Each octave reads a different part of the lattice.
      sum += octave(at, x * f + o * 37.1, y * f + o * 91.7) * amp;
      total += amp;
      amp /= 2;
    }
    return sum / total;
  };
};
