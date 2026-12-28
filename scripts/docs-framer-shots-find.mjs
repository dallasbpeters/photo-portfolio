/**
 * Finds a component's own picture inside the picture of the whole page. Framer
 * can't say where a part of a page sits: for anything it hasn't drawn on the
 * canvas it answers 200 by 200. The part's own picture has the site's menu
 * over its top, so the page's picture is the one to cut from.
 */

const MENU = 170;
const RUN = 48;
const STEP = 16;
const ROWS = 7;
const ENOUGH = 4;
const CLOSE = 14;

const spread = (data, start, length) => {
  let sum = 0;
  let squares = 0;
  for (let i = start; i < start + length; i += 1) {
    sum += data[i];
    squares += data[i] * data[i];
  }
  return squares / length - (sum / length) ** 2;
};

/** The busiest short run of pixels in each of a few bands of the part. */
const marksOf = ({ data, height, width }) => {
  const run = Math.min(RUN, width);
  const top = height > MENU + ROWS ? MENU : 0;
  const band = (height - top) / ROWS;
  const marks = [];
  for (let row = 0; row < ROWS; row += 1) {
    let best = { busy: 0 };
    const end = Math.min(height, Math.floor(top + band * (row + 1)));
    for (let y = Math.floor(top + band * row); y < end; y += 1) {
      for (let x = 0; x + run <= width; x += STEP) {
        const busy = spread(data, y * width + x, run);
        if (busy > best.busy) {
          best = { busy, x, y };
        }
      }
    }
    if (best.busy > 20) {
      marks.push(best);
    }
  }
  return { marks: marks.sort((a, b) => b.busy - a.busy), run };
};

const differs = (page, at, part, from, run) => {
  const limit = CLOSE * run;
  let total = 0;
  for (let i = 0; i < run; i += 1) {
    total += Math.abs(page[at + i] - part[from + i]);
    if (total > limit) {
      return true;
    }
  }
  return false;
};

/**
 * Both pictures are one byte of gray for each pixel, at the same scale.
 * @typedef {{ data: Uint8Array, height: number, width: number }} Gray
 * @param {Gray} page
 * @param {Gray} part
 * @returns {{ x: number, y: number } | null} where the part starts
 */
export const findPart = (page, part) => {
  const { marks, run } = marksOf(part);
  const needed = Math.min(ENOUGH, marks.length);
  const farthest = Math.max(0, page.width - part.width);
  const matches = (mark, x, y) => {
    const row = y + mark.y;
    return (
      row < page.height &&
      !differs(
        page.data,
        row * page.width + x + mark.x,
        part.data,
        mark.y * part.width + mark.x,
        run
      )
    );
  };
  for (const first of marks) {
    for (let y = 0; y + first.y < page.height; y += 1) {
      for (let x = 0; x <= farthest; x += 1) {
        if (
          matches(first, x, y) &&
          marks.filter((mark) => matches(mark, x, y)).length >= needed
        ) {
          return { x, y };
        }
      }
    }
  }
  return null;
};
