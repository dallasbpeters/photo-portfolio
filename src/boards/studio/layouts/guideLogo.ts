import type { StudioParam, StudioValues } from "../types";
import { column, logoTile } from "./guideParts";
import { rect } from "./layoutKit";
import { type Roles, rolesOf } from "./layoutRoles";
import type { LayoutKit } from "./layoutTool";

/**
 * The guidelines' logo page: the logo on tiles of color, touching, the
 * first with its clear space marked, and the words beside them. How many
 * tiles, the color of each, and whether the clear space shows are settings;
 * on Auto the tiles take the ground, the accent and the kit's boldest other
 * color.
 */

export const GUIDE_LOGO = "guide-logo";
const isLogoPage = (v: StudioValues) => v.layout === GUIDE_LOGO;

const HEX6 = /^#[\da-f]{6}$/i;

const saturationOf = (hex: string) => {
  const n = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
  return (Math.max(...n) - Math.min(...n)) / 255;
};

/** The boldest kit color that is neither the ground nor the accent. */
const boldest = (palette: string[], c: Roles) =>
  [...palette]
    .filter((p) => HEX6.test(p) && p !== c.ground && p !== c.accent)
    .map((p) => ({ p, s: saturationOf(p) }))
    .sort((a, b) => b.s - a.s)[0]?.p ?? c.muted;

/** Each tile's color on Auto. */
const autoTiles = (palette: string[], c: Roles): string[] => [
  c.ground === c.ink ? c.muted : c.ground,
  c.accent,
  boldest(palette, c),
];

const TILE_KEYS = ["logoTile1", "logoTile2", "logoTile3"] as const;

const tileColors = (k: LayoutKit): string[] => {
  const auto = autoTiles(k.palette, k.c);
  return TILE_KEYS.map((key, i) => {
    const own = k.v[key];
    return typeof own === "string" && HEX6.test(own) ? own : (auto[i] ?? "");
  });
};

interface Box {
  h: number;
  w: number;
  x: number;
  y: number;
}

/** The tile area split for 1, 2 or 3 tiles: the first big, the rest beside it. */
const tilesIn = (area: Box, count: number, wide: boolean): Box[] => {
  if (count <= 1) {
    return [area];
  }
  const main = wide
    ? { ...area, w: area.w * 0.62 }
    : { ...area, h: area.h * 0.62 };
  const rest = wide
    ? { h: area.h, w: area.w - main.w, x: area.x + main.w, y: area.y }
    : { h: area.h - main.h, w: area.w, x: area.x, y: area.y + main.h };
  if (count === 2) {
    return [main, rest];
  }
  return wide
    ? [
        main,
        { ...rest, h: rest.h / 2 },
        { ...rest, h: rest.h / 2, y: rest.y + rest.h / 2 },
      ]
    : [
        main,
        { ...rest, w: rest.w / 2 },
        { ...rest, w: rest.w / 2, x: rest.x + rest.w / 2 },
      ];
};

export const logoPage = (k: LayoutKit): string => {
  const { c, m, u, W, H, v } = k;
  const area = k.wide
    ? { h: H, w: W * 0.6, x: 0, y: 0 }
    : { h: H * 0.58, w: W, x: 0, y: 0 };
  const count = Math.min(3, Math.max(1, Number(v.logoTiles) || 3));
  const colors = tileColors(k);
  const space = v.logoSpace === true;
  const tiles = tilesIn(area, count, k.wide)
    .map((tile, i) =>
      logoTile(k, tile, colors[i] ?? c.ground, space && i === 0)
    )
    .join("");
  const edge = k.wide
    ? rect(area.w - 0.5, 0, Math.max(1, u * 0.15), H, c.muted)
    : rect(0, area.h - 0.5, W, Math.max(1, u * 0.15), c.muted);
  const box = k.wide
    ? { h: H - m * 2, w: W - area.w - m * 2, x: area.w + m, y: m }
    : { h: H - area.h - m * 1.6, w: W - m * 2, x: m, y: area.h + m * 0.8 };
  return tiles + edge + column(k, box, u * 8);
};

const tileParam = (i: number): StudioParam => ({
  auto: (v, palette, brand) =>
    autoTiles(palette, rolesOf(palette, v, brand))[i] ?? "",
  default: "",
  key: TILE_KEYS[i] ?? "logoTile1",
  label: `Tile ${i + 1} color`,
  type: "color",
  when: (v) => isLogoPage(v) && (Number(v.logoTiles) || 3) > i,
});

export const LOGO_PARAMS: StudioParam[] = [
  {
    default: "3",
    key: "logoTiles",
    label: "Logo tiles",
    options: [
      { label: "Three", value: "3" },
      { label: "Two", value: "2" },
      { label: "One", value: "1" },
    ],
    type: "select",
    when: isLogoPage,
  },
  tileParam(0),
  tileParam(1),
  tileParam(2),
  {
    // Off unless asked: the logo shows clean, with no lines around it.
    default: false,
    key: "logoSpace",
    label: "Show clear space",
    type: "checkbox",
    when: isLogoPage,
  },
];
