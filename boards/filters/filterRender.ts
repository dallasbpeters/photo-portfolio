import {
  renderShaderStack,
  SHADER_EXPORT_MAX,
} from "../canvas/renderShaderStack";
import type { FilterDef, ItemFilter } from "./filterModel";
import { filterStack } from "./filterModel";

/**
 * Filters drawn to still pictures: small previews for the picker, and the
 * full-size picture Flatten keeps.
 */

/** Large enough that size-bound effects (a CRT grid, film glow) still read. */
const PREVIEW_SIDE = 320;

const loadImage = (src: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("The picture could not be read."));
    img.src = src;
  });

const SAMPLE = 32;
const FLAT_SPREAD = 2;

/**
 * Whether a picture is one flat color. Some effects draw a frame before
 * their picture has loaded (CRT: solid black), and the capture takes it as
 * ready; a filtered picture is never truly flat, so it is drawn again.
 */
const isFlat = async (blob: Blob): Promise<boolean> => {
  const bitmap = await createImageBitmap(blob);
  const canvas = new OffscreenCanvas(SAMPLE, SAMPLE);
  const g = canvas.getContext("2d");
  if (!g) {
    return false;
  }
  g.drawImage(bitmap, 0, 0, SAMPLE, SAMPLE);
  bitmap.close();
  const { data } = g.getImageData(0, 0, SAMPLE, SAMPLE);
  let low = 255;
  let high = 0;
  for (let i = 0; i < data.length; i += 4) {
    const value =
      ((data[i] ?? 0) + (data[i + 1] ?? 0) + (data[i + 2] ?? 0)) / 3;
    low = Math.min(low, value);
    high = Math.max(high, value);
  }
  return high - low <= FLAT_SPREAD;
};

/** The stack drawn, waiting past frames that come back flat. */
const renderSettled = async (
  config: Parameters<typeof renderShaderStack>[0],
  url: string,
  size: { height: number; width: number }
): Promise<Blob> =>
  renderShaderStack(config, url, size, async (blob) => !(await isFlat(blob)));

/**
 * The filtered picture laid over the source at `mix`, then cut to the
 * source's own see-through parts. A shader draws every pixel solid, so a PNG
 * or SVG with a clear background would otherwise come back on black.
 */
const keepSourceAlpha = async (
  filtered: Blob,
  source: HTMLImageElement,
  mix: number
): Promise<Blob> => {
  const over = await loadImage(URL.createObjectURL(filtered));
  const canvas = document.createElement("canvas");
  canvas.width = over.naturalWidth;
  canvas.height = over.naturalHeight;
  const g = canvas.getContext("2d");
  if (!g) {
    URL.revokeObjectURL(over.src);
    throw new Error("The picture could not be drawn.");
  }
  const { height, width } = canvas;
  // The source covers the canvas, as the shader's own picture does.
  const scale = Math.max(
    width / Math.max(source.naturalWidth, 1),
    height / Math.max(source.naturalHeight, 1)
  );
  const w = source.naturalWidth * scale;
  const h = source.naturalHeight * scale;
  const drawSource = () =>
    g.drawImage(source, (width - w) / 2, (height - h) / 2, w, h);
  if (mix < 1) {
    drawSource();
  }
  g.globalAlpha = mix;
  g.drawImage(over, 0, 0, width, height);
  URL.revokeObjectURL(over.src);
  g.globalAlpha = 1;
  g.globalCompositeOperation = "destination-in";
  drawSource();
  const out = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png")
  );
  if (!out) {
    throw new Error("The picture could not be drawn.");
  }
  return out;
};

const previews = new Map<string, Promise<string>>();
const loaded = new Map<string, Promise<unknown>>();

/**
 * The picture loaded and decoded before any effect draws it. Some effects
 * (CRT, film, contour lines) read their picture once as they start, and
 * drew it black or blank while it was still loading.
 */
const ready = (url: string): Promise<unknown> => {
  let done = loaded.get(url);
  if (!done) {
    done = loadImage(url).then((img) => img.decode());
    loaded.set(url, done);
    done.catch(() => loaded.delete(url));
  }
  return done;
};

/** Three at a time: quicker than one, far inside the page's WebGL limit. */
const LANES = 3;
const lanes: Promise<unknown>[] = Array.from({ length: LANES }, () =>
  Promise.resolve()
);
let next = 0;

/**
 * A small still of the filter on this picture, as an object URL. A few at
 * a time, and kept: each is a WebGL render, and twenty at once would ask
 * the browser for more drawing contexts than it gives a page.
 */
export const filterPreview = (
  def: FilterDef,
  url: string,
  aspect: number
): Promise<string> => {
  const key = `${def.id}|${url}`;
  const known = previews.get(key);
  if (known) {
    return known;
  }
  const width = aspect >= 1 ? PREVIEW_SIDE : Math.round(PREVIEW_SIDE * aspect);
  const height = aspect >= 1 ? Math.round(PREVIEW_SIDE / aspect) : PREVIEW_SIDE;
  const lane = next % LANES;
  next += 1;
  const made = (lanes[lane] ?? Promise.resolve()).then(async () => {
    await ready(url);
    const blob = await renderSettled(
      filterStack(def, { id: def.id, values: {} }),
      url,
      { height, width }
    );
    return URL.createObjectURL(
      await keepSourceAlpha(blob, await loadImage(url), 1)
    );
  });
  lanes[lane] = made.catch(() => undefined);
  previews.set(key, made);
  made.catch(() => previews.delete(key));
  return made;
};

/**
 * The picture with its filter, at the picture's own size, as a PNG: the
 * filter laid over the picture as strongly as its mix. `maxSide` caps the
 * longer side, for a still that is only shown, not kept: a 4000-pixel photo
 * took half a minute at full size.
 */
export const flattenFilter = async (
  def: FilterDef,
  filter: ItemFilter,
  url: string,
  maxSide = SHADER_EXPORT_MAX
): Promise<Blob> => {
  await ready(url);
  const source = await loadImage(url);
  // No larger than a shader can draw in one go.
  const fit = Math.min(
    1,
    Math.min(maxSide, SHADER_EXPORT_MAX) /
      Math.max(source.naturalWidth, source.naturalHeight, 1)
  );
  const width = Math.round(source.naturalWidth * fit);
  const height = Math.round(source.naturalHeight * fit);
  const filtered = await renderSettled(filterStack(def, filter), url, {
    height,
    width,
  });
  return await keepSourceAlpha(filtered, source, filter.mix ?? 1);
};
