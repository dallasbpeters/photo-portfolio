import {
  CanvasTexture,
  RepeatWrapping,
  SRGBColorSpace,
  type Texture,
  TextureLoader,
} from "three";
import type { MockupSurface } from "./settings";

/**
 * The surfaces an object can sit on: drawn here, from noise, so they are our
 * own and cost nothing. A flat lay on oak or marble, a bottle on concrete,
 * cards on linen. Each is a tile that repeats across the surface behind the
 * object, which then takes the object's shadow and the key light like any
 * real tabletop. Paper, linen and concrete take the background color; oak,
 * marble and terrazzo are what they are.
 *
 * Fabric is the one photographed surface: a woven tile and its normal map
 * from public/mockups/surfaces, made pale so it too takes the color.
 */

const FABRIC = "/mockups/surfaces/fabric.jpg";
const FABRIC_NORMAL = "/mockups/surfaces/fabric-normal.jpg";
let fabricImage: Promise<HTMLImageElement> | null = null;
let fabricNormal: Texture | null = null;

const TILE = 512;

/** A repeatable value noise: smooth, and seamless at the tile's edges. */
const noise = (period: number, seed: number) => {
  const grid: number[] = [];
  let s = seed * 9301 + 49_297;
  for (let i = 0; i < period * period; i += 1) {
    s = (s * 9301 + 49_297) % 233_280;
    grid.push(s / 233_280);
  }
  const at = (x: number, y: number) =>
    grid[
      (((y % period) + period) % period) * period +
        (((x % period) + period) % period)
    ];
  return (u: number, v: number) => {
    const x = u * period;
    const y = v * period;
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = x - x0;
    const fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const top = at(x0, y0) * (1 - sx) + at(x0 + 1, y0) * sx;
    const foot = at(x0, y0 + 1) * (1 - sx) + at(x0 + 1, y0 + 1) * sx;
    return top * (1 - sy) + foot * sy;
  };
};

/** Layered noise, 0..1, from `octaves` periods doubling from `base`. */
const fbm = (base: number, octaves: number, seed: number) => {
  const layers = Array.from({ length: octaves }, (_, i) =>
    noise(base * 2 ** i, seed + i)
  );
  return (u: number, v: number) => {
    let sum = 0;
    let amp = 0.5;
    let total = 0;
    for (const n of layers) {
      sum += n(u, v) * amp;
      total += amp;
      amp *= 0.5;
    }
    return sum / total;
  };
};

const hexRgb = (hex: string): [number, number, number] => [
  Number.parseInt(hex.slice(1, 3), 16),
  Number.parseInt(hex.slice(3, 5), 16),
  Number.parseInt(hex.slice(5, 7), 16),
];

type Shader = (u: number, v: number) => [number, number, number];

const SHADERS: Record<
  Exclude<MockupSurface, "none" | "fabric">,
  (tint: [number, number, number]) => Shader
> = {
  concrete: (tint) => {
    const cloud = fbm(4, 5, 3);
    const grit = noise(256, 11);
    return (u, v) => {
      const k = 0.82 + (cloud(u, v) - 0.5) * 0.3 + (grit(u, v) - 0.5) * 0.12;
      return [tint[0] * k, tint[1] * k, tint[2] * k];
    };
  },
  linen: (tint) => {
    const slub = noise(64, 5);
    const fine = noise(256, 7);
    return (u, v) => {
      const warp = Math.sin(u * Math.PI * 2 * 128 + slub(u, v) * 3) * 0.5 + 0.5;
      const weft = Math.sin(v * Math.PI * 2 * 128 + slub(v, u) * 3) * 0.5 + 0.5;
      const k = 0.86 + (warp * weft - 0.25) * 0.14 + (fine(u, v) - 0.5) * 0.06;
      return [tint[0] * k, tint[1] * k, tint[2] * k];
    };
  },
  marble: () => {
    const turb = fbm(3, 6, 21);
    const cloud = fbm(2, 3, 29);
    return (u, v) => {
      const vein = Math.abs(
        Math.sin((u + v * 0.5 + turb(u, v) * 1.6) * Math.PI * 4)
      );
      const line = vein ** 0.25;
      const base = 236 + (cloud(u, v) - 0.5) * 16;
      const dark = (1 - line) * 110;
      return [base - dark, base - dark * 0.95, base - dark * 0.85];
    };
  },
  oak: () => {
    const grain = fbm(2, 4, 13);
    const fleck = noise(128, 17);
    return (u, v) => {
      const ring = Math.sin((v * 48 + grain(u, v) * 9) * Math.PI);
      const seam = (v * 4) % 1 < 0.006 ? 0.72 : 1;
      const k = (0.86 + ring * 0.06 + (fleck(u, v * 4) - 0.5) * 0.1) * seam;
      return [182 * k, 140 * k, 100 * k];
    };
  },
  paper: (tint) => {
    const fibre = fbm(16, 4, 31);
    return (u, v) => {
      const k = 0.95 + (fibre(u, v) - 0.5) * 0.08;
      return [tint[0] * k, tint[1] * k, tint[2] * k];
    };
  },
  terrazzo: () => {
    const cloud = fbm(4, 3, 41);
    const chip = noise(160, 43);
    const hue = noise(96, 47);
    const chips: [number, number, number][] = [
      [198, 120, 92],
      [64, 72, 70],
      [214, 182, 120],
      [150, 162, 150],
    ];
    return (u, v) => {
      const base = 232 + (cloud(u, v) - 0.5) * 10;
      if (chip(u, v) > 0.8) {
        return chips[Math.floor(hue(u, v) * chips.length) % chips.length];
      }
      return [base, base - 3, base - 8];
    };
  },
};

const made = new Map<string, Texture>();

/** The fabric tile in `color`: the color at once, the weave on it once loaded. */
const fabricTexture = (color: string): Texture => {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 1024;
  const t = new CanvasTexture(canvas);
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    fabricImage ??= new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = FABRIC;
    });
    fabricImage
      .then((image) => {
        ctx.globalCompositeOperation = "multiply";
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
        t.needsUpdate = true;
      })
      .catch(() => undefined);
  }
  return t;
};

/** The surface's normal map: fabric has one, the drawn surfaces none. */
export const surfaceNormal = (surface: MockupSurface): Texture | null => {
  if (surface !== "fabric") {
    return null;
  }
  if (!fabricNormal) {
    fabricNormal = new TextureLoader().load(FABRIC_NORMAL);
    fabricNormal.wrapS = RepeatWrapping;
    fabricNormal.wrapT = RepeatWrapping;
  }
  return fabricNormal;
};

/** The surface's tile, made once per kind and color and kept. */
export const surfaceTexture = (
  surface: Exclude<MockupSurface, "none">,
  color: string
): Texture => {
  const tinted =
    surface === "concrete" ||
    surface === "linen" ||
    surface === "paper" ||
    surface === "fabric";
  const key = tinted ? `${surface}|${color}` : surface;
  const kept = made.get(key);
  if (kept) {
    return kept;
  }
  if (surface === "fabric") {
    const t = fabricTexture(color);
    t.colorSpace = SRGBColorSpace;
    t.wrapS = RepeatWrapping;
    t.wrapT = RepeatWrapping;
    t.anisotropy = 8;
    made.set(key, t);
    return t;
  }
  const canvas = document.createElement("canvas");
  canvas.width = TILE;
  canvas.height = TILE;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const image = ctx.createImageData(TILE, TILE);
    const shade = SHADERS[surface](hexRgb(color));
    for (let y = 0; y < TILE; y += 1) {
      for (let x = 0; x < TILE; x += 1) {
        const [r, g, b] = shade(x / TILE, y / TILE);
        const i = (y * TILE + x) * 4;
        image.data[i] = r;
        image.data[i + 1] = g;
        image.data[i + 2] = b;
        image.data[i + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
  }
  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  t.wrapS = RepeatWrapping;
  t.wrapT = RepeatWrapping;
  t.anisotropy = 8;
  // Kept for the session; a handful of tiles at most, so never let go.
  made.set(key, t);
  return t;
};
