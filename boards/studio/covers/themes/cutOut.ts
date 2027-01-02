/**
 * Takes the plain ground out from behind a drawn object. The models are asked
 * for one flat ground, so everything reached from the edges in nearly the
 * same color is ground; a picture with no such ground is left as it is.
 */

/** How far a color may be from the ground's, over the three channels. */
const NEAR = 42;
/** How much of the edge has to be ground for there to be one. */
const MOST_OF_EDGE = 0.8;

type Pixels = Pick<ImageData, "data" | "height" | "width">;

const edgeOf = ({ height, width }: Pixels): number[] => {
  const out: number[] = [];
  for (let x = 0; x < width; x += 1) {
    out.push(x, (height - 1) * width + x);
  }
  for (let y = 0; y < height; y += 1) {
    out.push(y * width, y * width + width - 1);
  }
  return out;
};

const middle = (list: number[]): number =>
  [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)] ?? 0;

/** The places beside one, those that are on the picture. */
const besides = (i: number, width: number, count: number): number[] => {
  const x = i % width;
  return [
    ...(x > 0 ? [i - 1] : []),
    ...(x < width - 1 ? [i + 1] : []),
    i - width,
    i + width,
  ].filter((next) => next >= 0 && next < count);
};

/**
 * Clears the ground in place. False, and nothing changed, without one. In a
 * drawing of one color, what shows between its lines is ground too, `inside`.
 */
export const clearGround = (pixels: Pixels, inside = false): boolean => {
  const { data, height, width } = pixels;
  const edge = edgeOf(pixels);
  const ground = [0, 1, 2].map((c) =>
    middle(edge.map((i) => data[i * 4 + c] ?? 0))
  );
  const off = (i: number): number =>
    Math.hypot(...ground.map((value, c) => (data[i * 4 + c] ?? 0) - value));
  const started = edge.filter((i) => off(i) < NEAR);
  if (started.length < edge.length * MOST_OF_EDGE) {
    return false;
  }
  const seen = new Uint8Array(width * height);
  const queue = inside
    ? Array.from(seen.keys()).filter((i) => off(i) < NEAR)
    : [...new Set(started)];
  for (const i of queue) {
    seen[i] = 1;
  }
  while (queue.length > 0) {
    const i = queue.pop() as number;
    data[i * 4 + 3] = 0;
    for (const next of besides(i, width, seen.length)) {
      if (seen[next]) {
        continue;
      }
      const far = off(next);
      if (far < NEAR) {
        seen[next] = 1;
        queue.push(next);
      } else if (far < NEAR * 2) {
        // The soft edge between the two: part of each.
        data[next * 4 + 3] = Math.min(
          data[next * 4 + 3] ?? 255,
          Math.round((255 * (far - NEAR)) / NEAR)
        );
      }
    }
  }
  return true;
};

/** The box that holds everything still showing. */
export const boundsOf = ({
  data,
  height,
  width,
}: Pixels): { h: number; w: number; x: number; y: number } => {
  let [left, top, right, foot] = [width, height, 0, 0];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if ((data[(y * width + x) * 4 + 3] ?? 0) > 8) {
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        foot = Math.max(foot, y);
      }
    }
  }
  return right < left
    ? { h: height, w: width, x: 0, y: 0 }
    : { h: foot - top + 1, w: right - left + 1, x: left, y: top };
};

/** A drawn object on its own, or null where it has no plain ground. */
export const cutOut = async (
  blob: Blob,
  inside = false
): Promise<Blob | null> => {
  const picture = await createImageBitmap(blob);
  const canvas = document.createElement("canvas");
  canvas.width = picture.width;
  canvas.height = picture.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    return null;
  }
  ctx.drawImage(picture, 0, 0);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  if (!clearGround(pixels, inside)) {
    return null;
  }
  const box = boundsOf(pixels);
  canvas.width = box.w;
  canvas.height = box.h;
  ctx.putImageData(pixels, -box.x, -box.y);
  return await new Promise((resolve) =>
    canvas.toBlob((out) => resolve(out), "image/png")
  );
};
