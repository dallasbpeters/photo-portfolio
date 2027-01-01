import { esc, r2 } from "../rng";
import { type Art, onGround, type Sheet } from "./coverArt";
import { type MotifColors, motifsFor, TURNS } from "./coverMotifs";

/** Small drawings dealt onto a grid: a few large, the rest in the gaps. */

/** Picks by share, never the color just used. */
const picker =
  (shares: readonly [string, number][], random: () => number) =>
  (not: string): string => {
    const open = shares.filter(([color]) => color !== not);
    let at = random() * open.reduce((sum, [, share]) => sum + share, 0);
    for (const [color, share] of open) {
      at -= share;
      if (at <= 0) {
        return color;
      }
    }
    return open.at(-1)?.[0] ?? not;
  };

/** Every drawing once in a new order, then again, so none crowds the rest. */
const dealer = (names: readonly string[], random: () => number) => {
  let bag: string[] = [];
  return (): string => {
    if (bag.length === 0) {
      bag = names
        .map((name) => ({ at: random(), name }))
        .sort((a, b) => a.at - b.at)
        .map(({ name }) => name);
    }
    return bag.pop() ?? names[0] ?? "";
  };
};

export interface Deal {
  /** Tiles along the picture's short side. */
  across: number;
  /** How much of what the large ones leave is filled, from 0 to 1. */
  fill: number;
  /** The large drawings, each as so many tiles across. */
  large: readonly number[];
}

interface Spot {
  span: number;
  x: number;
  y: number;
}

/** Large drawings first, wherever they fit; then the gaps, some left empty. */
const spotsOf = (
  { cols, rows }: { cols: number; rows: number },
  { fill, large }: Pick<Deal, "fill" | "large">,
  random: () => number
): Spot[] => {
  const used = new Set<number>();
  const cellsOf = ({ span, x, y }: Spot) =>
    Array.from(
      { length: span * span },
      (_, i) => (y + Math.floor(i / span)) * cols + x + (i % span)
    );
  const spots: Spot[] = [];
  const place = (spot: Spot): boolean => {
    const cells = cellsOf(spot);
    if (cells.some((cell) => used.has(cell))) {
      return false;
    }
    for (const cell of cells) {
      used.add(cell);
    }
    spots.push(spot);
    return true;
  };
  const most = Math.min(cols, rows);
  for (const wanted of large) {
    const span = Math.min(wanted, most);
    for (let tries = 0; tries < 60; tries += 1) {
      const x = Math.floor(random() * (cols - span + 1));
      const y = Math.floor(random() * (rows - span + 1));
      if (place({ span, x, y })) {
        break;
      }
    }
  }
  for (let cell = 0; cell < cols * rows; cell += 1) {
    if (!used.has(cell) && random() < fill) {
      place({ span: 1, x: cell % cols, y: Math.floor(cell / cols) });
    }
  }
  return spots;
};

export const dealt =
  (set: "pages" | "shapes", { across, fill, large }: Deal): Art =>
  (sheet: Sheet) => {
    const { h, inks, random, scale, w } = sheet;
    const tiles = Math.max(2, across / scale);
    // Whole tiles across the width; down, the last row is cut evenly at both ends.
    const cols = Math.max(1, Math.round(w / (Math.min(w, h) / tiles)));
    const tile = w / cols;
    const rows = Math.max(1, Math.ceil(r2(h / tile)));
    const top = (h - rows * tile) / 2;
    const color = picker(inks.shares, random);
    const motifs = motifsFor(set);
    const deal = dealer(Object.keys(motifs), random);

    let last = inks.ground;
    const drawn = spotsOf({ cols, rows }, { fill, large }, random).map(
      ({ span, x, y }) => {
        const name = deal();
        const main = color(last);
        last = main;
        const turn = TURNS.has(name) ? 90 * Math.floor(random() * 4) : 0;
        const colors: MotifColors = {
          accent: esc(color(main)),
          ground: esc(inks.ground),
          main: esc(main),
        };
        const art = motifs[name]?.(colors, random) ?? "";
        // Space round a page, as shapes fill their tile and pages don't.
        const room = set === "pages" ? 0.86 : 1;
        const size = Math.round(((tile * span * room) / 100) * 1e4) / 1e4;
        const inset = (tile * span * (1 - room)) / 2;
        const at = `translate(${r2(x * tile + inset)} ${r2(top + y * tile + inset)}) scale(${size})`;
        return `<g transform="${at}${turn ? ` rotate(${turn} 50 50)` : ""}">${art}</g>`;
      }
    );
    return onGround(sheet, drawn.join(""));
  };
