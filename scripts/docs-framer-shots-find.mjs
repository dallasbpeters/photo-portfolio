/**
 * Finds a component's own picture inside the picture of the whole page. Framer
 * can't say where a part of a page sits: for anything it hasn't drawn on the
 * canvas it answers 200 by 200. The part's own picture has the site's menu
 * over its top, so the page's picture is the one to cut from.
 */

const MENU = 170;
const WIDE = 48;
const TALL = 8;
const STEP = 12;
const BANDS = 8;
const CLOSE = 12;
const FAR = 70;
const BUSY = 60;
const SURE = 0.6;

/** How much a patch changes from left to right and from top to bottom. */
const busyness = ({ data, width }, x, y, wide, tall) => {
  let across = 0;
  let down = 0;
  for (let row = y; row < y + tall; row += 1) {
    for (let i = row * width + x + 1; i < row * width + x + wide; i += 1) {
      across += Math.abs(data[i] - data[i - 1]);
      if (row > y) {
        down += Math.abs(data[i] - data[i - width]);
      }
    }
  }
  return Math.min(across, down) / tall;
};

/**
 * The busiest patch in each of a few bands of the part. A patch has to change
 * both ways: a line across the page looks the same all along it.
 */
const patchesOf = (part) => {
  const wide = Math.min(WIDE, part.width);
  const tall = Math.min(TALL, part.height);
  const top = part.height > MENU + TALL * 2 ? MENU : 0;
  const band = (part.height - top) / BANDS;
  const patches = [];
  for (let i = 0; i < BANDS; i += 1) {
    let best = { busy: BUSY };
    const end = Math.min(part.height - tall, top + band * (i + 1));
    for (let y = Math.floor(top + band * i); y <= end; y += tall / 2) {
      for (let x = 0; x + wide <= part.width; x += STEP) {
        const busy = busyness(part, x, y, wide, tall);
        if (busy > best.busy) {
          best = { busy, x, y };
        }
      }
    }
    if (best.x !== undefined) {
      patches.push(best);
    }
  }
  return { patches: patches.sort((a, b) => b.busy - a.busy), tall, wide };
};

const differs = (page, at, part, from, { tall, wide }) => {
  // Most spots are wrong, and a few pixels on the way down show it.
  for (let i = 0; i < tall; i += 1) {
    const across = Math.floor((i * (wide - 1)) / tall);
    const there = page.data[at + i * page.width + across];
    if (Math.abs(there - part.data[from + i * part.width + across]) > FAR) {
      return true;
    }
  }
  let total = 0;
  for (let row = 0; row < tall; row += 1) {
    const start = at + row * page.width;
    const own = from + row * part.width;
    for (let i = 0; i < wide; i += 1) {
      total += Math.abs(page.data[start + i] - part.data[own + i]);
    }
    if (total > CLOSE * wide * (row + 1) * 2) {
      return true;
    }
  }
  return total > CLOSE * wide * tall;
};

/**
 * Both pictures are one byte of gray for each pixel, at the same scale.
 * @typedef {{ data: Uint8Array, height: number, width: number }} Gray
 * @param {Gray} page
 * @param {Gray} part
 * @returns {{ x: number, y: number } | null} where the part starts, or null
 * when too little of it shows anywhere on the page
 */
export const findPart = (page, part) => {
  const { patches, tall, wide } = patchesOf(part);
  const size = { tall, wide };
  const matches = (patch, x, y) =>
    y + patch.y + tall <= page.height &&
    !differs(
      page,
      (y + patch.y) * page.width + x + patch.x,
      part,
      patch.y * part.width + patch.x,
      size
    );
  const farthest = Math.max(0, page.width - part.width);
  let best = { count: 0, x: 0, y: 0 };
  for (const [i, first] of patches.entries()) {
    if (best.count >= patches.length - i) {
      break;
    }
    for (let y = 0; y + first.y + tall <= page.height; y += 1) {
      for (let x = 0; x <= farthest; x += 1) {
        if (matches(first, x, y)) {
          const { length: count } = patches.filter((patch) =>
            matches(patch, x, y)
          );
          if (count > best.count) {
            best = { count, x, y };
          }
        }
      }
    }
  }
  return best.count > 0 && best.count >= patches.length * SURE
    ? { x: best.x, y: best.y }
    : null;
};
