import { r2 } from "../rng";
import {
  type Art,
  block,
  layersOf,
  nearMiddle,
  onGround,
  onTop,
  pickOf,
  placesFor,
  rules,
  type Sheet,
  type Slab,
  sidesOf,
} from "./coverArt";

import { deeper } from "./coverInks";

/**
 * Cover Patterns made of paper: stacks of documents, results tables, and
 * checklists. Writing is only ever bars, and numbers only ever blocks.
 */

/** A page of 100 by 100: a title, and lines of writing. */
const writing = (random: () => number, mark: string, title: string): string => {
  const lines = Array.from({ length: 6 }, (_, i) =>
    block([12, 36 + i * 9.5, i % 3 === 2 ? 34 + random() * 24 : 76, 3.6], mark)
  );
  return block([12, 12, 34 + random() * 26, 10], title) + lines.join("");
};

/** A small table on a page of 100 by 100. */
const smallTable = (random: () => number, mark: string): string => {
  const cells = Array.from({ length: 12 }, (_, i) =>
    block(
      [14 + (i % 3) * 25, 38 + Math.floor(i / 3) * 14, 8 + random() * 11, 5],
      mark
    )
  );
  return block([10, 12, 80, 15], mark) + cells.join("");
};

/** Stacks of documents in even rows, some of them tall. */
export const stacks: Art = (sheet: Sheet) => {
  const { h, inks, random, scale, w } = sheet;
  const u = Math.min(w, h) * 0.27 * scale;
  const v = u * 1.32;
  const thin = u * 0.034;
  const most = 20;
  const places = placesFor(sheet, {
    tallest: most * thin,
    u: u * 1.5,
    v: v * 1.4,
  });
  const chosen = nearMiddle(places, sheet);
  const tops = [inks.sheet, inks.sheet, inks.sheet, inks.solid[1]];
  const body = places.map((place) => {
    const count = 2 + Math.floor(random() ** 1.7 * (most - 2));
    const slab: Slab = { ...place, rise: count * thin, u, v };
    const plain = pickOf(tops, random) ?? inks.sheet;
    const top = place === chosen ? inks.accent : plain;
    const mark = top === inks.mark ? inks.sheet : inks.mark;
    const layers = layersOf(slab, count);
    return (
      sidesOf(slab, top, top === inks.sheet ? inks.side : deeper(top, 0.35)) +
      rules(layers.left, mark, thin * 0.16) +
      rules(layers.right, top, thin * 0.16) +
      onTop(
        slab,
        block([0, 0, 100, 100], top) +
          (random() < 0.3
            ? smallTable(random, mark)
            : writing(random, mark, mark))
      )
    );
  });
  return onGround(sheet, body.join(""));
};

const COLS = 5;
const ROWS = 6;

/** Large results tables lying side by side, a few cells picked out. */
export const tables: Art = (sheet: Sheet) => {
  const { h, inks, random, scale, w } = sheet;
  const u = Math.min(w, h) * 0.74 * scale;
  const rise = u * 0.045;
  const places = placesFor(sheet, { tallest: rise, u: u * 1.1, v: u * 1.1 });
  const chosen = nearMiddle(places, sheet);
  const [cw, ch] = [100 / COLS, 86 / ROWS];
  const second = inks.solid.find((c) => c !== inks.mark && c !== inks.sheet);
  const body = places.map((place) => {
    const slab: Slab = { ...place, rise, u, v: u };
    const lit = Math.floor(random() * COLS * ROWS);
    const cells = Array.from({ length: COLS * ROWS }, (_, i) => {
      const x = (i % COLS) * cw;
      const y = 14 + Math.floor(i / COLS) * ch;
      if (i === lit && place === chosen) {
        return block([x, y, cw, ch], inks.accent);
      }
      if (random() < 0.13) {
        return block([x, y, cw, ch], second ?? inks.mark);
      }
      return block(
        [
          x + cw * 0.18,
          y + ch * 0.38,
          cw * (0.25 + random() * 0.38),
          ch * 0.24,
        ],
        inks.mark
      );
    });
    const lines = [
      ...Array.from({ length: COLS - 1 }, (_, i) => {
        const x = (i + 1) * cw;
        return [[x, 14] as const, [x, 100] as const] as const;
      }),
      ...Array.from({ length: ROWS - 1 }, (_, i) => {
        const y = 14 + (i + 1) * ch;
        return [[0, y] as const, [100, y] as const] as const;
      }),
    ];
    return (
      sidesOf(slab, second ?? inks.side, inks.side) +
      onTop(
        slab,
        block([0, 0, 100, 100], inks.sheet) +
          block([0, 0, 100, 14], inks.mark) +
          cells.join("") +
          rules(lines, inks.mark, 0.5)
      )
    );
  });
  return onGround(sheet, body.join(""));
};

/** Columns of cards, each with a box to tick and two lines of writing. */
export const checklists: Art = (sheet: Sheet) => {
  const { h, inks, random, scale, w } = sheet;
  const wanted = Math.min(w, h) * 0.56 * scale;
  const cols = Math.max(1, Math.round(w / wanted));
  const col = w / cols;
  const gap = col * 0.07;
  const row = col * 0.27;
  const rows = Math.ceil(h / row) + 2;
  const chosen = Math.floor(random() * cols) + cols * Math.floor(rows / 2);
  const cards = Array.from({ length: cols * rows }, (_, i) => {
    const x = (i % cols) * col + gap / 2;
    const y =
      Math.floor(i / cols) * row -
      ((i % cols) % 2 === 0 ? 0 : row / 2) -
      row / 4;
    const [cw, ch] = [col - gap, row - gap];
    const card = random() < 0.22 ? (inks.solid[1] ?? inks.sheet) : inks.sheet;
    const fill = i === chosen ? inks.accent : card;
    const mark = fill === inks.mark ? inks.sheet : inks.mark;
    const box = ch * 0.46;
    const [bx, by] = [x + ch * 0.27, y + ch * 0.27];
    const edge = box * 0.16;
    const open = random() < 0.45;
    const from = bx + box + ch * 0.3;
    const long = x + cw - ch * 0.3 - from;
    return (
      block([x, y, cw, ch], fill) +
      block([bx, by, box, box], mark) +
      (open
        ? block([bx + edge, by + edge, box - edge * 2, box - edge * 2], fill)
        : "") +
      block(
        [from, y + ch * 0.29, long * (0.6 + random() * 0.4), ch * 0.14],
        mark
      ) +
      block(
        [from, r2(y + ch * 0.57), long * (0.3 + random() * 0.35), ch * 0.14],
        mark
      )
    );
  });
  return onGround(sheet, cards.join(""));
};
