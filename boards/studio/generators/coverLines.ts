import { esc, r2 } from "../rng";
import {
  type Art,
  block,
  onGround,
  type Sheet,
  shape,
  strongOf,
} from "./coverArt";

/**
 * Cover Patterns that are studies of a line: one line repeated, a little
 * heavier each time, so a set of flat strokes reads as light falling across
 * the picture. Every one fills the sheet, and one line in each is the accent.
 */

type Point = [number, number];

const count = (usual: number, { scale }: Sheet, least = 5): number =>
  Math.max(least, Math.round(usual / scale));

const ends = (n: number): number[] => Array.from({ length: n }, (_, i) => i);

/**
 * Each line's color: thin ones in the sheet's own, the heavy end in one of the
 * brand's, and one line past the middle that stands out.
 */
const inksFor = (
  n: number,
  sheet: Sheet,
  chosen = Math.floor(n * (0.5 + sheet.random() * 0.3))
): ((i: number) => string) => {
  const { inks } = sheet;
  const strong = strongOf(sheet);
  return (i) => {
    if (i === chosen) {
      return inks.accent;
    }
    return i / n < 0.62 ? inks.sheet : strong;
  };
};

/** Turned over, or end to end, by chance: the same study, another way up. */
const flipped = ({ h, random, w }: Sheet, body: string): string => {
  const [across, down] = [random() < 0.5, random() < 0.5];
  const way = `translate(${across ? w : 0} ${down ? h : 0}) scale(${across ? -1 : 1} ${down ? -1 : 1})`;
  return `<g transform="${way}">${body}</g>`;
};

/** Level stripes, each thicker than the last. */
export const stripes: Art = (sheet) => {
  const { h, w } = sheet;
  const n = count(19, sheet);
  const step = h / n;
  const ink = inksFor(n, sheet);
  const body = ends(n).map((i) => {
    const thick = step * (0.05 + 0.87 * (i / (n - 1)) ** 1.15);
    return block([0, (i + 0.5) * step - thick / 2, w, thick], ink(i));
  });
  return onGround(sheet, flipped(sheet, body.join("")));
};

/** Two fans of fine wedges, from opposite corners. */
export const fan: Art = (sheet) => {
  const { h, inks, random, w } = sheet;
  const n = count(24, sheet, 8);
  const step = w / n;
  const strong = strongOf(sheet);
  const chosen = Math.floor(n * (0.3 + random() * 0.4));
  const wedges = ends(n).map((i) => {
    const x = (i + 0.3) * step;
    return (
      shape(
        [
          [0, h],
          [x, 0],
          [x + step * 0.42, 0],
        ],
        i === chosen ? inks.accent : inks.sheet
      ) +
      shape(
        [
          [w, 0],
          [x, h],
          [x + step * 0.42, h],
        ],
        strong
      )
    );
  });
  return onGround(sheet, flipped(sheet, wedges.join("")));
};

/** Long spikes side by side, from hairlines to solid. */
export const spikes: Art = (sheet) => {
  const { h, w } = sheet;
  const n = count((22 * w) / Math.min(w, h) / 1.78, sheet);
  const step = w / n;
  const ink = inksFor(n, sheet);
  const body = ends(n).map((i) => {
    const middle = (i + 0.5) * step;
    const foot = step * (0.07 + 0.92 * (i / (n - 1)));
    return shape(
      [
        [middle - step * 0.015, 0],
        [middle + step * 0.015, 0],
        [middle + foot / 2, h],
        [middle - foot / 2, h],
      ],
      ink(i)
    );
  });
  return onGround(sheet, flipped(sheet, body.join("")));
};

/** Corners inside corners, heavier toward the outside one. */
export const corners: Art = (sheet) => {
  const { h, w } = sheet;
  const n = count(17, sheet);
  const step = Math.min(w, h) / n;
  const ink = inksFor(n, sheet);
  const body = ends(n).map((i) => {
    const d = i * step;
    const thick = step * (0.9 - 0.8 * (i / (n - 1)));
    return shape(
      [
        [0, d],
        [w - d, d],
        [w - d, h],
        [w - d - thick, h],
        [w - d - thick, d + thick],
        [0, d + thick],
      ],
      ink(n - 1 - i)
    );
  });
  return onGround(sheet, flipped(sheet, body.join("")));
};

/** The outline of something, drawn again and again as it moves and grows. */
export const echo: Art = (sheet) => {
  const { h, w } = sheet;
  const n = count(13, sheet);
  const least = Math.min(w, h);
  const ink = inksFor(n, sheet, n - 1);
  // As large as the sheet takes, with room to move, and in the middle of it.
  const most = Math.min(h * 0.9, w * 0.62);
  const drift = Math.min(w * 0.38, w * 0.94 - most * 1.02);
  const from = (w - drift - most * 1.02) / 2;
  const body = ends(n).map((i) => {
    const t = i / (n - 1);
    const size = most * (0.38 + 0.62 * t);
    const x = from + drift * t;
    const y = (h + most) / 2;
    const d = `M${r2(x)} ${r2(y)}L${r2(x + size * 0.62)} ${r2(y - size)}L${r2(x + size * 1.02)} ${r2(y - size * 0.12)}L${r2(x + size * 0.2)} ${r2(y - size * 0.34)}`;
    return `<path d="${d}" fill="none" stroke="${esc(ink(i))}" stroke-width="${r2(least * (0.003 + 0.016 * t))}" stroke-miterlimit="8"/>`;
  });
  return onGround(sheet, body.join(""));
};

const STEPS = 56;

/** A strip between two edges, so a line can swell along its length. */
const ribbon = (
  at: (t: number) => { thick: number; x: number; y: number },
  level: boolean
): Point[] => {
  const along = Array.from({ length: STEPS + 1 }, (_, i) => at(i / STEPS));
  const side = (by: number) =>
    along.map(
      ({ thick, x, y }): Point =>
        level ? [x, y + (by * thick) / 2] : [x + (by * thick) / 2, y]
    );
  return [...side(-1), ...side(1).reverse()];
};

/** Level lines bent into waves, heavier where they crowd. */
export const warp: Art = (sheet) => {
  const { h, random, w } = sheet;
  const n = count(26, sheet, 8);
  const swing = h * 0.13;
  const step = (h + swing * 2.6) / n;
  const [p, q] = [random() * 6.3, random() * 6.3];
  const ink = inksFor(n, sheet);
  const body = ends(n).map((i) =>
    shape(
      ribbon((t) => {
        const down = i / n;
        const bend =
          Math.sin(t * 6.3 + p + down * 2.2) * 0.75 +
          Math.sin(t * 3.1 + q - down * 1.4) * 0.55;
        const light = 0.5 + 0.5 * Math.sin(t * 5 + q + down * 3.4);
        return {
          thick: step * (0.1 + 0.68 * light),
          x: t * w,
          y: (i + 0.5) * step - swing * 1.3 + bend * swing,
        };
      }, true),
      ink(i)
    )
  );
  return onGround(sheet, body.join(""));
};

/** Upright lines pushed aside, like cloth over an edge. */
export const folds: Art = (sheet) => {
  const { h, random, w } = sheet;
  const n = count((40 * w) / Math.min(w, h) / 1.78, sheet, 10);
  const turn = random() * 6.3;
  const ink = inksFor(n, sheet);
  const body = ends(n).map((i) => {
    const u = (i + 0.5) / n;
    return shape(
      ribbon((t) => {
        // The middle lines move most, and the outer ones hold still.
        const give = Math.sin(Math.PI * u) * w * 0.24;
        return {
          thick: (w / n) * (0.16 + 0.34 * u),
          x: u * w + Math.sin(t * 5.4 + turn + u * 2) * give,
          y: t * h,
        };
      }, false),
      ink(i)
    );
  });
  return onGround(sheet, body.join(""));
};

/** Outlines one inside another, out past the edges of the sheet. */
const inside =
  (
    outline: (r: number) => string,
    { first, last }: { first: number; last: number }
  ) =>
  (sheet: Sheet): string => {
    const { h, random, w } = sheet;
    const step = (Math.min(w, h) / 22) * sheet.scale;
    const [cx, cy] = [w * (0.32 + random() * 0.36), h * 0.5];
    const reach = Math.hypot(Math.max(cx, w - cx), cy) * 1.16;
    const n = Math.ceil(reach / step);
    const ink = inksFor(n, sheet, Math.floor(n * (0.18 + random() * 0.14)));
    const body = ends(n).map((i) => {
      const t = Math.min(1, i / (n * 0.8));
      const thick = step * (first + (last - first) * t);
      return `<path d="${outline((i + 0.5) * step)}" stroke="${esc(ink(i))}" stroke-width="${r2(thick)}"/>`;
    });
    return onGround(
      sheet,
      `<g fill="none" transform="translate(${r2(cx)} ${r2(cy)})">${body.join("")}</g>`
    );
  };

/** Thin rings round one point, each heavier than the one inside it. */
export const rings: Art = inside(
  (r) =>
    `M${r2(-r)} 0a${r2(r)} ${r2(r)} 0 1 0 ${r2(r * 2)} 0a${r2(r)} ${r2(r)} 0 1 0 ${r2(-r * 2)} 0Z`,
  { first: 0.1, last: 0.82 }
);

/** The same with six sides. */
export const hexagons: Art = inside(
  (r) =>
    `M${ends(6)
      .map((i) => {
        const a = (Math.PI / 3) * i + Math.PI / 6;
        return `${r2(Math.cos(a) * r)} ${r2(Math.sin(a) * r)}`;
      })
      .join("L")}Z`,
  { first: 0.1, last: 0.82 }
);

/** A great disc cut out of slanted stripes. */
export const disc: Art = (sheet) => {
  const { h, random, w } = sheet;
  const n = count(17, sheet);
  const r = Math.min(w, h) * 0.45;
  const step = (r * 2) / n;
  const ink = inksFor(n, sheet);
  const half = (at: number) => Math.sqrt(Math.max(0, r * r - at * at));
  const body = ends(n).map((i) => {
    const thick = step * (0.08 + 0.82 * (i / (n - 1)));
    const middle = -r + (i + 0.5) * step;
    const [a, b] = [middle - thick / 2, middle + thick / 2];
    // Its two ends follow the edge of the disc.
    const d = `M${r2(-half(a))} ${r2(a)}H${r2(half(a))}A${r2(r)} ${r2(r)} 0 0 1 ${r2(half(b))} ${r2(b)}H${r2(-half(b))}A${r2(r)} ${r2(r)} 0 0 1 ${r2(-half(a))} ${r2(a)}Z`;
    return `<path d="${d}" fill="${esc(ink(i))}"/>`;
  });
  const turn = -45 + Math.floor(random() * 4) * 90;
  return onGround(
    sheet,
    `<g transform="translate(${r2(w / 2)} ${r2(h / 2)}) rotate(${turn})">${body.join("")}</g>`
  );
};
