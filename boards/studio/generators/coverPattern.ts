import { coverColorsFrom } from "../../../config/coverScene";
import { esc, r2, rng, svgDoc } from "../rng";
import type { ImageTool, StudioParam, StudioValues } from "../types";
import { numOr } from "./cellField";
import { motifsFor, TURNS } from "./coverMotifs";

/**
 * Cover Pattern: flat drawings of different sizes fitted to a grid, for the
 * top of a how-to or a list. Free to make as many as it takes: it is drawn
 * here, from a number, and the same number always gives the same picture.
 */

type Part = "accent" | "ground" | "main" | "paper" | "second";

const PAPER = "#f7f7f2";
const HEX6 = /^#[0-9a-f]{6}$/i;

const channels = (hex: string): number[] =>
  [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));

const brightness = (hex: string): number =>
  channels(hex).reduce((sum, c) => sum + c, 0);

/** The brand's lightest color, for the drawings that are nearly white. */
const paperFrom = (palette: readonly string[]): string =>
  palette
    .filter((hex) => HEX6.test(hex) && brightness(hex) > 690)
    .sort((a, b) => brightness(a) - brightness(b))[0] ?? PAPER;

/** `a` with some of `b` in it: a deeper main color, so it isn't one flat tone. */
const mix = (a: string, b: string, share: number): string => {
  if (!(HEX6.test(a) && HEX6.test(b))) {
    return a;
  }
  const to = channels(b);
  return `#${channels(a)
    .map((c, i) =>
      Math.round(c * (1 - share) + (to[i] ?? c) * share)
        .toString(16)
        .padStart(2, "0")
    )
    .join("")}`;
};

const brandColor = (part: Part, palette: readonly string[]): string =>
  part === "paper" ? paperFrom(palette) : coverColorsFrom(palette)[part];

const colorParam = (part: Part, label: string): StudioParam => ({
  auto: (_values, palette) => brandColor(part, palette),
  default: "",
  key: part,
  label,
  type: "color",
});

const colorsOf = (v: StudioValues, palette: readonly string[]) => {
  const used = (part: Part) => String(v[part] || brandColor(part, palette));
  return {
    accent: used("accent"),
    ground: used("ground"),
    main: used("main"),
    paper: used("paper"),
    second: used("second"),
  };
};

/** The ground, and the colors the drawings on it take, each with its share. */
const paintsOf = (v: StudioValues, palette: readonly string[]) => {
  const c = colorsOf(v, palette);
  const under: Record<string, string> = {
    main: c.main,
    paper: c.paper,
    second: c.second,
  };
  const ground = under[String(v.on)] ?? c.ground;
  const shares: [string, number][] = [
    [c.main, 4],
    [mix(c.main, c.ground, 0.35), 2.5],
    [c.second, 4],
    [c.accent, 1.4],
    [c.paper, 2],
    [c.ground, 2],
  ];
  return { ground, shares: shares.filter(([color]) => color !== ground) };
};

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

interface Spot {
  span: number;
  x: number;
  y: number;
}

/** How many tiles across the first few large drawings are; the rest are 2. */
const LARGE_SPANS = [4, 3, 3];

/** Large drawings first, wherever they fit; then the gaps, some left empty. */
const spotsOf = (
  { cols, rows }: { cols: number; rows: number },
  { fill, large }: { fill: number; large: number },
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
  for (let i = 0; i < large; i += 1) {
    const span = Math.min(LARGE_SPANS.at(i) ?? 2, most);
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

const render: ImageTool["render"] = (v, { height, palette, width }) => {
  const random = rng((Number(v.seed) || 1) * 7919);
  const across = Math.max(3, Math.round(numOr(v.across, 9)));
  // Whole tiles across the width; down, the last row is cut evenly at both ends.
  const cols = Math.max(
    1,
    Math.round(width / (Math.min(width, height) / across))
  );
  const tile = width / cols;
  const rows = Math.max(1, Math.ceil(r2(height / tile)));
  const top = (height - rows * tile) / 2;

  const { ground, shares } = paintsOf(v, palette);
  const color = picker(shares, random);
  const motifs = motifsFor(v.drawings);
  const deal = dealer(Object.keys(motifs), random);

  let last = ground;
  const drawn = spotsOf(
    { cols, rows },
    {
      fill: numOr(v.fill, 62) / 100,
      large: Math.round(numOr(v.large, 9)),
    },
    random
  ).map(({ span, x, y }) => {
    const name = deal();
    const main = color(last);
    last = main;
    const turn = TURNS.has(name) ? 90 * Math.floor(random() * 4) : 0;
    const art =
      motifs[name]?.(
        { accent: esc(color(main)), ground: esc(ground), main: esc(main) },
        random
      ) ?? "";
    const scale = Math.round(((tile * span) / 100) * 1e4) / 1e4;
    const at = `translate(${r2(x * tile)} ${r2(top + y * tile)}) scale(${scale})`;
    return `<g transform="${at}${turn ? ` rotate(${turn} 50 50)` : ""}">${art}</g>`;
  });
  return svgDoc(
    width,
    height,
    `<rect width="${width}" height="${height}" fill="${esc(ground)}"/>${drawn.join("")}`
  );
};

export const coverPatternTool: ImageTool = {
  blurb:
    "Flat drawings in mixed sizes fitted to a grid, for the top of a how-to or a list. Shuffle until one looks right. Free, and it goes in as an SVG.",
  // Its own group, so a client's area isn't offered it with the picture tools.
  group: "Covers",
  id: "cover-pattern",
  kind: "image",
  looks: [
    { name: "Dark", values: {} },
    { name: "Main color", values: { on: "main" } },
    { name: "Second color", values: { on: "second" } },
    { name: "Paper", values: { on: "paper" } },
    { name: "Few and large", values: { across: 6, fill: 30, large: 6 } },
  ],
  name: "Cover Pattern",
  params: [
    {
      default: "research",
      key: "drawings",
      label: "Drawings",
      options: [
        { label: "Research", value: "research" },
        { label: "Plain shapes", value: "plain" },
        { label: "Both", value: "both" },
      ],
      type: "select",
    },
    {
      default: "ground",
      key: "on",
      label: "Ground",
      options: [
        { label: "Dark", value: "ground" },
        { label: "Main color", value: "main" },
        { label: "Second color", value: "second" },
        { label: "Paper", value: "paper" },
      ],
      type: "select",
    },
    {
      default: 9,
      key: "across",
      label: "Tiles, short side",
      max: 16,
      min: 4,
      type: "range",
    },
    {
      default: 9,
      key: "large",
      label: "Large drawings",
      max: 16,
      min: 0,
      type: "range",
    },
    {
      default: 62,
      key: "fill",
      label: "Small ones, %",
      max: 100,
      min: 0,
      type: "range",
    },
    colorParam("main", "Main"),
    colorParam("second", "Second"),
    colorParam("accent", "Accent"),
    colorParam("paper", "Paper"),
    colorParam("ground", "Dark"),
    { key: "seed", label: "Arrangement", type: "seed" },
  ],
  render,
  // Flat shapes through and through, so it stays vector and prints sharp.
  vector: true,
};
