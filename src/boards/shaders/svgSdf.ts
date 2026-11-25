/**
 * An SVG's outline as a signed distance field, for the shader library's
 * shape effects (Glass, Frost, Chrome, Crystal, Liquid Metal, Emboss…).
 *
 * The library draws those effects inside a shape, and takes a custom shape as
 * a `shapeSdfUrl`: a 512×512 grid saying, for every point, how far it is from
 * the shape's edge. shaders.com builds that file on its own server. Built here
 * instead, in the browser, so a board's SVG becomes glass without being sent
 * anywhere and without a file to keep: the board stores the SVG's address and
 * the field is rebuilt from it when it is drawn.
 *
 * The format matches the library's loader (loadSdfFromUrl) and what
 * shaders.com's generator writes, checked against two of its files:
 * - 512×512, the top row first, as unsigned 16-bit numbers, v = n / 32767.5 − 1;
 * - negative inside, positive outside, in grid cells ÷ 512;
 * - the SVG's own canvas (its viewBox) fitted to 90% of the grid, centred.
 */

export const SDF_SIZE = 512;
/** How much of the grid the SVG's canvas fills: the rest is room to glow. */
const FILL = 0.9;
const FAR = 1e20;
/** A pixel at least this opaque is inside the shape. */
const INSIDE_ALPHA = 128;

interface Box {
  h: number;
  w: number;
  x: number;
  y: number;
}

const NUMBERS = /[\s,]+/;

/** The SVG's canvas: its viewBox, else its width and height. */
export const canvasOf = (svg: string): Box | null => {
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  const root = doc.documentElement;
  if (doc.querySelector("parsererror") || root.localName !== "svg") {
    return null;
  }
  const box = (root.getAttribute("viewBox") ?? "")
    .trim()
    .split(NUMBERS)
    .map(Number);
  if (box.length === 4 && box.every(Number.isFinite) && box[2] && box[3]) {
    const [x = 0, y = 0, w = 0, h = 0] = box;
    return w > 0 && h > 0 ? { h, w, x, y } : null;
  }
  const w = Number.parseFloat(root.getAttribute("width") ?? "");
  const h = Number.parseFloat(root.getAttribute("height") ?? "");
  return w > 0 && h > 0 ? { h, w, x: 0, y: 0 } : null;
};

/**
 * The squared distance to the nearest set cell along one line
 * (Felzenszwalb and Huttenlocher's lower envelope of parabolas).
 */
const line = (
  f: Float64Array,
  n: number,
  d: Float64Array,
  v: Int32Array,
  z: Float64Array
) => {
  const meet = (q: number, p: number) =>
    ((f[q] ?? FAR) + q * q - ((f[p] ?? FAR) + p * p)) / (2 * q - 2 * p);
  let k = 0;
  v[0] = 0;
  z[0] = Number.NEGATIVE_INFINITY;
  z[1] = Number.POSITIVE_INFINITY;
  for (let q = 1; q < n; q += 1) {
    let s = meet(q, v[k] ?? 0);
    while (s <= (z[k] ?? Number.NEGATIVE_INFINITY)) {
      k -= 1;
      s = meet(q, v[k] ?? 0);
    }
    k += 1;
    v[k] = q;
    z[k] = s;
    z[k + 1] = Number.POSITIVE_INFINITY;
  }
  k = 0;
  for (let q = 0; q < n; q += 1) {
    while ((z[k + 1] ?? Number.POSITIVE_INFINITY) < q) {
      k += 1;
    }
    const p = v[k] ?? 0;
    d[q] = (q - p) * (q - p) + (f[p] ?? FAR);
  }
};

/** Each cell's straight-line distance to the nearest cell where `on` is true. */
export const distanceTo = (on: Uint8Array, size: number): Float64Array => {
  const grid = new Float64Array(size * size);
  for (let i = 0; i < grid.length; i += 1) {
    grid[i] = on[i] ? 0 : FAR;
  }
  const f = new Float64Array(size);
  const d = new Float64Array(size);
  const v = new Int32Array(size);
  const z = new Float64Array(size + 1);
  for (let x = 0; x < size; x += 1) {
    for (let y = 0; y < size; y += 1) {
      f[y] = grid[y * size + x] ?? FAR;
    }
    line(f, size, d, v, z);
    for (let y = 0; y < size; y += 1) {
      grid[y * size + x] = d[y] ?? FAR;
    }
  }
  for (let y = 0; y < size; y += 1) {
    const row = y * size;
    for (let x = 0; x < size; x += 1) {
      f[x] = grid[row + x] ?? FAR;
    }
    line(f, size, d, v, z);
    for (let x = 0; x < size; x += 1) {
      grid[row + x] = Math.sqrt(d[x] ?? FAR);
    }
  }
  return grid;
};

/**
 * The field for a filled/empty mask: distance to the edge, negative inside.
 * Half a cell is taken off each side so the edge sits between cells, where
 * it really is, rather than on the first cell in or out.
 */
export const signedField = (inside: Uint8Array, size: number): Float32Array => {
  const outside = new Uint8Array(inside.length);
  for (let i = 0; i < inside.length; i += 1) {
    outside[i] = inside[i] ? 0 : 1;
  }
  const toInside = distanceTo(inside, size);
  const toOutside = distanceTo(outside, size);
  const field = new Float32Array(inside.length);
  for (let i = 0; i < field.length; i += 1) {
    const cells = inside[i]
      ? -((toOutside[i] ?? 0) - 0.5)
      : (toInside[i] ?? 0) - 0.5;
    field[i] = cells / size;
  }
  return field;
};

/** The field as the library's compact file: 16-bit, little-endian. */
export const packField = (field: Float32Array): ArrayBuffer => {
  const out = new Uint16Array(field.length);
  for (let i = 0; i < field.length; i += 1) {
    const v = Math.min(1, Math.max(-1, field[i] ?? 1));
    out[i] = Math.round((v + 1) * 32_767.5);
  }
  return out.buffer;
};

const decoded = (url: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("The SVG couldn't be drawn"));
    img.src = url;
  });

/** Where the SVG is filled, drawn the way shaders.com fits it to the grid. */
export const maskOfSvg = async (svg: string): Promise<Uint8Array> => {
  const box = canvasOf(svg);
  if (!box) {
    throw new Error("That isn't an SVG with a size or viewBox");
  }
  const scale = (SDF_SIZE * FILL) / Math.max(box.w, box.h);
  const w = box.w * scale;
  const h = box.h * scale;
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const img = await decoded(url);
    const canvas = document.createElement("canvas");
    canvas.width = SDF_SIZE;
    canvas.height = SDF_SIZE;
    const g = canvas.getContext("2d", { willReadFrequently: true });
    if (!g) {
      throw new Error("This browser can't draw the SVG");
    }
    g.drawImage(img, (SDF_SIZE - w) / 2, (SDF_SIZE - h) / 2, w, h);
    const { data } = g.getImageData(0, 0, SDF_SIZE, SDF_SIZE);
    const mask = new Uint8Array(SDF_SIZE * SDF_SIZE);
    for (let i = 0; i < mask.length; i += 1) {
      mask[i] = (data[i * 4 + 3] ?? 0) >= INSIDE_ALPHA ? 1 : 0;
    }
    return mask;
  } finally {
    URL.revokeObjectURL(url);
  }
};

/** An SVG's field, as a file the library can load from a local address. */
export const sdfFileOfSvg = async (svg: string): Promise<Blob> => {
  const mask = await maskOfSvg(svg);
  if (!mask.some(Boolean)) {
    throw new Error("The SVG has nothing filled in to make a shape from");
  }
  return new Blob([packField(signedField(mask, SDF_SIZE))], {
    type: "application/octet-stream",
  });
};

const made = new Map<string, Promise<string>>();

/**
 * The field for the SVG at `svgUrl`, as a local blob: address, made once per
 * SVG and kept for the page's life (every Glass on a board can share one).
 */
export const sdfUrlForSvg = (svgUrl: string): Promise<string> => {
  const had = made.get(svgUrl);
  if (had) {
    return had;
  }
  const making = (async () => {
    const res = await fetch(svgUrl);
    if (!res.ok) {
      throw new Error(`The SVG couldn't be fetched (${res.status})`);
    }
    return URL.createObjectURL(await sdfFileOfSvg(await res.text()));
  })();
  made.set(svgUrl, making);
  // A failure isn't kept: the next try may find the file.
  making.catch(() => made.delete(svgUrl));
  return making;
};
