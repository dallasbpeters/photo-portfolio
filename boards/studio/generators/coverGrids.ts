import { esc, r2 } from "../rng";
import {
  ACROSS,
  type Art,
  block,
  DOWN,
  nearMiddle,
  onGround,
  pickOf,
  placesFor,
  rules,
  type Sheet,
  strongOf,
} from "./coverArt";
import { deeper } from "./coverInks";

/** Cover Patterns set out on a grid, and ones built from planes. */

interface Cell {
  /** How far across and down its middle is, from 0 to 1. */
  u: number;
  v: number;
  x: number;
  y: number;
}

/** Square cells over the whole sheet, `across` of them on its short side. */
const cellsOf = ({ h, scale, w }: Sheet, across: number) => {
  const cols = Math.max(3, Math.round(((w / Math.min(w, h)) * across) / scale));
  const size = w / cols;
  const rows = Math.ceil(r2(h / size));
  const top = (h - rows * size) / 2;
  const cells = Array.from({ length: cols * rows }, (_, i): Cell => {
    const [col, row] = [i % cols, Math.floor(i / cols)];
    return {
      u: (col + 0.5) / cols,
      v: (row + 0.5) / rows,
      x: (col + 0.5) * size,
      y: top + (row + 0.5) * size,
    };
  });
  return { cells, cols, rows, size, top };
};

/** Squares that grow toward two opposite corners. */
export const squares: Art = (sheet) => {
  const { inks, random } = sheet;
  const { cells, size } = cellsOf(sheet, 11);
  const mirror = random() < 0.5;
  const chosen = pickOf(
    cells.filter(({ u, v }) => Math.abs((mirror ? 1 - u : u) - v) > 0.45),
    random
  );
  const strong = strongOf(sheet);
  const body = cells.map((cell) => {
    const lean = (mirror ? 1 - cell.u : cell.u) - cell.v;
    const side = size * (0.1 + 0.82 * Math.min(1, Math.abs(lean) * 1.15));
    const ink = lean > 0 ? inks.sheet : strong;
    return block(
      [cell.x - side / 2, cell.y - side / 2, side, side],
      cell === chosen ? inks.accent : ink
    );
  });
  return onGround(sheet, body.join(""));
};

/** Short dashes that lean with the place they are in. */
export const dashes: Art = (sheet) => {
  const { inks, random } = sheet;
  const { cells, size } = cellsOf(sheet, 11);
  const [cu, cv] = [0.35 + random() * 0.3, 0.4 + random() * 0.2];
  const lean = random() < 0.5 ? 1 : -1;
  const chosen = pickOf(
    cells.filter(({ u, v }) => Math.hypot(u - cu, v - cv) < 0.25),
    random
  );
  const strong = strongOf(sheet);
  const body = cells.map((cell) => {
    const [du, dv] = [cell.u - cu, cell.v - cv];
    const turn = lean * du * dv * 420;
    const far = Math.min(1, Math.hypot(du, dv) * 1.5);
    const wide = size * (0.34 - 0.24 * far);
    const ink = far < 0.5 ? inks.sheet : strong;
    return `<rect x="${r2(-wide / 2)}" y="${r2(-size * 0.42)}" width="${r2(wide)}" height="${r2(size * 0.84)}" fill="${esc(cell === chosen ? inks.accent : ink)}" transform="translate(${r2(cell.x)} ${r2(cell.y)}) rotate(${r2(turn)})"/>`;
  });
  return onGround(sheet, body.join(""));
};

/** Thin rings on a grid, growing until they link. */
export const links: Art = (sheet) => {
  const { inks, random } = sheet;
  const { cells, size } = cellsOf(sheet, 9);
  const chosen = pickOf(cells, random);
  const mirror = random() < 0.5;
  const strong = strongOf(sheet);
  const body = cells.map((cell) => {
    const t = ((mirror ? 1 - cell.u : cell.u) + cell.v) / 2;
    const ink = t < 0.55 ? inks.sheet : strong;
    return `<circle cx="${r2(cell.x)}" cy="${r2(cell.y)}" r="${r2(size * (0.14 + 0.72 * t))}" stroke="${esc(cell === chosen ? inks.accent : ink)}"/>`;
  });
  return onGround(
    sheet,
    `<g fill="none" stroke-width="${r2(size * 0.065)}">${body.join("")}</g>`
  );
};

/** Bands of color that step up and down a ruled grid. */
export const steps: Art = (sheet) => {
  const { h, inks, random, w } = sheet;
  const { cols, rows, size, top } = cellsOf(sheet, 13);
  const [main = inks.sheet, second = main, third = second] = inks.solid;
  const bands = [
    { at: 0.16, ink: third },
    { at: 0.36, ink: inks.accent },
    { at: 0.47, ink: second },
    { at: 0.74, ink: main },
  ];
  const body = bands.map(({ at, ink }) => {
    let edge = Math.round(rows * (at + (random() - 0.5) * 0.08));
    return Array.from({ length: cols }, (_, col) => {
      if (random() < 0.42) {
        edge += pickOf([-1, 1, edge > rows * at ? -1 : 1], random);
      }
      return block(
        [col * size - 0.5, top + edge * size, size + 1, h - top - edge * size],
        ink
      );
    }).join("");
  });
  const lines = [
    ...Array.from(
      { length: cols + 1 },
      (_, i) =>
        [
          [i * size, 0],
          [i * size, h],
        ] as const
    ),
    ...Array.from(
      { length: rows + 1 },
      (_, i) =>
        [
          [0, top + i * size],
          [w, top + i * size],
        ] as const
    ),
  ];
  return onGround(
    sheet,
    body.join("") + rules(lines, inks.ground, size * 0.045)
  );
};

/** A dense field of outlined blocks in rows, seen from above. */
export const city: Art = (sheet) => {
  const { h, inks, random, scale, w } = sheet;
  const size = Math.min(w, h) * 0.105 * scale;
  const [u, v] = [size, size * 0.5];
  const places = placesFor(sheet, { tallest: size * 3.4, u, v });
  const chosen = nearMiddle(places, sheet);
  const turn = random() * 6.3;
  const line = Math.max(0.6, size * 0.022);
  const face = (points: readonly (readonly [number, number])[], fill: string) =>
    `<path d="M${points.map(([x, y]) => `${r2(x)} ${r2(y)}`).join("L")}Z" fill="${esc(fill)}"/>`;
  const [main = inks.sheet, second = main] = inks.solid.filter(
    (c) => c !== inks.sheet
  );
  const body = places.map((place) => {
    const [a, b] = [(place.x - w / 2) / ACROSS, (place.y - h / 2) / DOWN];
    const row = Math.round((b - a) / 2 / v);
    const col = Math.round((a + b) / 2 / u);
    // A street of one color every few rows; the rest are plain.
    const street = ((row % 8) + 8) % 8;
    const wave =
      Math.sin(row * 0.45 + turn) + Math.sin(col * 0.5 + turn * 2) + 2;
    const own = random();
    // Streets keep one height; between them the blocks stand as they like.
    const usual = street > 4 ? 0.5 + wave * 0.1 : 0.3 + wave * 0.45 + own * 0.5;
    const rise = size * (place === chosen ? 3.2 : usual);
    const top =
      new Map([
        [5, main],
        [6, second],
      ]).get(street) ?? (own > 0.93 ? pickOf([main, second], random) : null);
    const ink = place === chosen ? inks.accent : (top ?? inks.sheet);
    const y = place.y - rise;
    const left = [place.x - ACROSS * v, y + DOWN * v] as const;
    const right = [place.x + ACROSS * u, y + DOWN * u] as const;
    const front = [place.x + ACROSS * (u - v), y + DOWN * (u + v)] as const;
    const down = ([px, py]: readonly [number, number]) =>
      [px, py + rise] as const;
    const plain = ink === inks.sheet;
    return (
      face([[place.x, y], right, front, left], ink) +
      face(
        [left, front, down(front), down(left)],
        plain ? ink : deeper(ink, 0.2)
      ) +
      face(
        [right, front, down(front), down(right)],
        plain ? ink : deeper(ink, 0.42)
      )
    );
  });
  return onGround(
    sheet,
    `<g stroke="${esc(inks.ground)}" stroke-width="${r2(line)}" stroke-linejoin="round">${body.join("")}</g>`
  );
};

/** See-through sheets, one behind another, that deepen where they overlap. */
export const planes: Art = (sheet) => {
  const { h, inks, random, scale, w } = sheet;
  const n = Math.max(5, Math.round(11 / scale));
  const tall = Math.min(w, h) * 0.98;
  const wide = Math.min(w * 0.94, tall * 1.5);
  const strong = inks.solid.filter((c) => c !== inks.sheet);
  const colors = [strong[0], strong[1], inks.sheet];
  const between = (a: number, b: number, t: number) => a + (b - a) * t;
  const body = Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1);
    const at = (x: number, y: number) =>
      `${r2(w / 2 + (x - 0.5) * wide)} ${r2(h / 2 + (y - 0.5) * tall)}`;
    const [left, right] = [between(0.02, 0.5, t), between(0.5, 0.98, t)];
    const d = `M${at(left, between(0.24, 0.32, t))}L${at(right, between(0.02, 0.2, t))}V${r2(h / 2 + (between(0.98, 0.84, t) - 0.5) * tall)}L${at(left, between(0.76, 0.7, t))}Z`;
    const ink = i === n - 1 ? inks.accent : colors[Math.floor(t * 3)];
    return `<path d="${d}" fill="${esc(ink ?? inks.sheet)}"/>`;
  });
  const mirror = random() < 0.5;
  return onGround(
    sheet,
    `<g fill-opacity="0.42"${mirror ? ` transform="translate(${w} 0) scale(-1 1)"` : ""}>${body.join("")}</g>`
  );
};

/** Frames inside frames, down to one small point. */
export const frames: Art = (sheet) => {
  const { h, inks, random, scale, w } = sheet;
  const n = Math.max(6, Math.round(15 / scale));
  const [x, y] = [0.3 + random() * 0.4, random() < 0.5 ? 1 : 0];
  const colors = [...inks.solid.slice(0, 3), inks.ground];
  const shrink = 0.84 ** scale;
  const body = Array.from({ length: n }, (_, i) => {
    const size = shrink ** (i + 1);
    return block(
      [x * w * (1 - size), y * h * (1 - size), w * size, h * size],
      i === n - 1 ? inks.accent : (colors[i % colors.length] ?? inks.sheet)
    );
  });
  return onGround(sheet, body.join(""));
};
