/**
 * Turns a screenshot into the picture a docs page shows. Every picture is the
 * same width. A wide section fills it; anything smaller sits in the middle of
 * a plain backdrop, dark behind light words and light behind dark ones, since
 * Framer's screenshot of a component has nothing behind it.
 */

const WIDTH = 1600;
const TALLEST = 2000;
const SHORTEST = 420;
const MARGIN = 96;
const FULL_WIDTH = 900;
const DARK = "#0b0d12";
const LIGHT = "#f3f1e7";
const QUALITY = 82;

/** How bright the drawn part is, 0 to 255, and whether it has any gaps. */
export const lookOf = (data) => {
  let light = 0;
  let weight = 0;
  let clear = 0;
  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3];
    light +=
      (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) * alpha;
    weight += alpha;
    if (alpha < 250) {
      clear += 1;
    }
  }
  return {
    brightness: weight === 0 ? 0 : light / weight,
    isEmpty: weight === 0,
    isSolid: clear / (data.length / 4) < 0.02,
  };
};

/**
 * @param {any} sharp the image library, installed by the workflow
 * @param {Buffer} png
 * @param {number} cssWidth the component's own width
 * @returns {Promise<Buffer | null>} null when there is nothing to see
 */
export const framed = async (sharp, png, cssWidth) => {
  const { data } = await sharp(png)
    .resize({ fit: "inside", height: 400, width: 400 })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { brightness, isEmpty, isSolid } = lookOf(data);
  if (isEmpty) {
    return null;
  }
  const backdrop = brightness > 128 ? DARK : LIGHT;
  const fills = isSolid && cssWidth >= FULL_WIDTH;
  const room = fills ? WIDTH : WIDTH - 2 * MARGIN;
  const inner = await sharp(png)
    .resize({ width: Math.min(room, Math.round(cssWidth * 2)) })
    .png()
    .toBuffer({ resolveWithObject: true });
  const height = Math.min(inner.info.height, TALLEST);
  const cut = await sharp(inner.data)
    .extract({ height, left: 0, top: 0, width: inner.info.width })
    .toBuffer();
  const tall = fills ? height : Math.max(height + 2 * MARGIN, SHORTEST);
  return await sharp({
    create: { background: backdrop, channels: 3, height: tall, width: WIDTH },
  })
    .composite([
      {
        input: cut,
        left: Math.round((WIDTH - inner.info.width) / 2),
        top: Math.round((tall - height) / 2),
      },
    ])
    .webp({ quality: QUALITY })
    .toBuffer();
};
