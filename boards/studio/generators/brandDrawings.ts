import { r2, svgDoc } from "../rng";
import type { ImageTool, RenderContext, StudioValues } from "../types";
import {
  BRAND_DRAWING_PARAMS,
  BRAND_DRAWING_SECTIONS,
} from "./brandDrawingParams";
import {
  DRAWINGS,
  type DrawingKind,
  type DrawShape,
  drawingKindOf,
  drawingShapes,
  FILLS_BY_DEFAULT,
  type Paint,
} from "./brandDrawingShapes";

/**
 * Brand Drawings: every drawing the Data Card makes (brandDrawingShapes.ts,
 * brandDrawingCardArt.ts),
 * made from the same drawing logic as the Data Card on the site, with every
 * number it fixes as a setting, and repeated as a pattern: tiles across and
 * down, gaps, a brick or half-drop offset, every other tile flipped or
 * turned, at any size in its tile. Lines keep their width in pixels however
 * big the drawing is, as on the card. Vector: each look is one path, so even
 * a dense pattern stays a small SVG.
 */

interface Tile {
  col: number;
  h: number;
  index: number;
  row: number;
  w: number;
  x: number;
  y: number;
}

interface Paints {
  accent: string;
  line: string;
  width: number;
}

/** One look's shapes as a single path, in one tile's crop or none. */
interface Group {
  clip: number | null;
  d: string;
  dash: string | null;
  fill: string | null;
  fillOpacity: number;
  round: boolean;
  stroke: string | null;
  width: number;
}

const num = (value: unknown, fallback: number): number => {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
};

const HEX = /^#[0-9a-f]{3,8}$/i;
const colorOr = (value: unknown, fallback: string) =>
  typeof value === "string" && HEX.test(value.trim()) ? value.trim() : fallback;

/** The colors drawn: the ones set, else the brand's ink and accent. */
export const paintsOf = (v: StudioValues, ctx: RenderContext): Paints => ({
  accent: colorOr(
    v.accentColor,
    ctx.brand?.accent ?? ctx.palette[0] ?? "#f8c63d"
  ),
  line: colorOr(v.lineColor, ctx.brand?.ink ?? ctx.palette.at(-2) ?? "#121210"),
  width: Math.max(0.1, num(v.lineWidth, 2)),
});

/** The background color, when Fill the background is on. */
export const groundOf = (v: StudioValues, ctx: RenderContext) =>
  v.fill === true ? colorOr(v.bg, ctx.brand?.background ?? "#ffffff") : null;

/** The card's dashes, sized by the line's width. */
const dashOf = (style: unknown, width: number): string | null => {
  const w = Math.max(width, 1);
  if (style === "dashed") {
    return `${r2(w * 5)} ${r2(w * 4)}`;
  }
  return style === "dotted" ? `0.01 ${r2(w * 3)}` : null;
};

interface Grid {
  byCol: boolean;
  byRow: boolean;
  gap: number;
  h: number;
  margin: number;
  w: number;
}

/** One place in the grid, or null for an extra tile a row doesn't need. */
const tileAt = (grid: Grid, row: number, col: number, index: number) => {
  const { gap, h, margin, w } = grid;
  const oddRow = Math.abs(row % 2) === 1;
  const oddCol = Math.abs(col % 2) === 1;
  const shiftX = grid.byRow && oddRow ? (w + gap) / 2 : 0;
  const shiftY = grid.byCol && oddCol ? (h + gap) / 2 : 0;
  // An extra tile is only for a row or column the offset moved in.
  if ((col < 0 && shiftX === 0) || (row < 0 && shiftY === 0)) {
    return null;
  }
  return {
    col,
    h,
    index,
    row,
    w,
    x: margin + col * (w + gap) + shiftX,
    y: margin + row * (h + gap) + shiftY,
  };
};

/** The tiles across the picture, with the extra ones an offset needs. */
export const tilesOf = (v: StudioValues, ctx: RenderContext): Tile[] => {
  const cols = Math.max(1, Math.round(num(v.cols, 1)));
  const rows = Math.max(1, Math.round(num(v.rows, 1)));
  const margin = Math.max(0, num(v.margin, 0));
  const gap = Math.max(0, num(v.gap, 0));
  const grid: Grid = {
    byCol: v.stagger === "columns",
    byRow: v.stagger === "rows",
    gap,
    h: Math.max(1, (ctx.height - margin * 2 - gap * (rows - 1)) / rows),
    margin,
    w: Math.max(1, (ctx.width - margin * 2 - gap * (cols - 1)) / cols),
  };
  const tiles: Tile[] = [];
  // An offset row starts half a tile in, so one more tile fills its far end.
  for (let row = grid.byCol ? -1 : 0; row < rows; row += 1) {
    for (let col = grid.byRow ? -1 : 0; col < cols; col += 1) {
      const tile = tileAt(grid, row, col, tiles.length);
      if (tile) {
        tiles.push(tile);
      }
    }
  }
  return tiles;
};

const ANCHOR: Record<string, [number, number]> = {
  bottom: [0.5, 1],
  "bottom-left": [0, 1],
  "bottom-right": [1, 1],
  center: [0.5, 0.5],
  left: [0, 0.5],
  right: [1, 0.5],
  top: [0.5, 0],
  "top-left": [0, 0],
  "top-right": [1, 0],
};

/** Maps the drawing's 100 by 100 square into one tile. */
/** Whether the drawing fills its tile and is cropped, or shows whole. */
const fitOf = (v: StudioValues, kind: DrawingKind) => {
  if (v.fit === "fit" || v.fit === "fill") {
    return v.fit;
  }
  return FILLS_BY_DEFAULT.has(kind) ? "fill" : "fit";
};

const placerOf = (v: StudioValues, kind: DrawingKind, tile: Tile) => {
  const fit = fitOf(v, kind);
  const base =
    fit === "fill" ? Math.max(tile.w, tile.h) : Math.min(tile.w, tile.h);
  const side = (base * Math.max(1, num(v.scale, 100))) / 100;
  const [ax, ay] = ANCHOR[String(v.anchor)] ?? [0.5, 0.5];
  const cx =
    tile.x + (tile.w - side) * ax + side / 2 + (num(v.moveX, 0) * tile.w) / 100;
  const cy =
    tile.y + (tile.h - side) * ay + side / 2 + (num(v.moveY, 0) * tile.h) / 100;
  const odd = Math.abs(tile.col + tile.row) % 2 === 1;
  const flip = odd ? String(v.flip ?? "none") : "none";
  const sx = flip === "across" || flip === "both" ? -1 : 1;
  const sy = flip === "down" || flip === "both" ? -1 : 1;
  const turn =
    ((num(v.rotate, 0) + (odd ? num(v.turnEvery, 0) : 0)) * Math.PI) / 180;
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const unit = side / 100;
  return {
    at: (x: number, y: number): [number, number] => {
      const dx = (x - 50) * unit * sx;
      const dy = (y - 50) * unit * sy;
      return [cx + dx * cos - dy * sin, cy + dx * sin + dy * cos];
    },
    unit,
  };
};

const pathOf = (shape: DrawShape, place: ReturnType<typeof placerOf>) => {
  if (shape.t === "circle") {
    const [x, y] = place.at(shape.x, shape.y);
    const r = r2(Math.max(0, shape.r * place.unit));
    return `M${r2(x - r)} ${r2(y)}a${r} ${r} 0 1 0 ${r2(r * 2)} 0a${r} ${r} 0 1 0 ${r2(-r * 2)} 0z`;
  }
  if (shape.t === "line") {
    const [x1, y1] = place.at(shape.x1, shape.y1);
    const [x2, y2] = place.at(shape.x2, shape.y2);
    return `M${r2(x1)} ${r2(y1)}L${r2(x2)} ${r2(y2)}`;
  }
  let d = "";
  for (let i = 0; i < shape.pts.length; i += 2) {
    const [x, y] = place.at(shape.pts[i] ?? 0, shape.pts[i + 1] ?? 0);
    d += `${i === 0 ? "M" : "L"}${r2(x)} ${r2(y)}`;
  }
  return shape.closed ? `${d}z` : d;
};

const colorFor = (paint: Paint | undefined, paints: Paints) =>
  paint ? paints[paint] : null;

/** How one shape is painted: its look, and the key shapes share it by. */
const widthOf = (shape: DrawShape, paints: Paints, unit: number) =>
  shape.unitWidth === undefined
    ? paints.width * (shape.widthScale ?? 1)
    : shape.unitWidth * unit;

/** The dashes a shape takes: its own, the lines', or none. */
const dashFor = (shape: DrawShape, paints: Paints, style: string | null) => {
  if (shape.plain) {
    return null;
  }
  const thick = r2(Math.max(paints.width, 1) * 2);
  // The layers' arrow is dashed even when the lines are solid.
  return shape.dashed && !style ? `${thick} ${thick}` : style;
};

const lookOf = (
  shape: DrawShape,
  paints: Paints,
  style: string | null,
  clip: number | null,
  round: boolean,
  unit: number
) => {
  const dash = dashFor(shape, paints, style);
  const look = {
    clip,
    dash,
    fill: shape.fill ? (shape.color ?? colorFor(shape.fill, paints)) : null,
    fillOpacity: shape.fillOpacity ?? 1,
    round: round && !shape.plain,
    stroke: colorFor(shape.stroke, paints),
    width: widthOf(shape, paints, unit),
  };
  const key = `${clip}|${look.fill}|${look.fillOpacity}|${look.stroke}|${dash}|${r2(look.width)}`;
  return { key, look };
};

/** Every tile's shapes, merged into one path per look. */
export const groupsOf = (v: StudioValues, ctx: RenderContext): Group[] => {
  const kind = drawingKindOf(v.drawing);
  const paints = paintsOf(v, ctx);
  const seed = Math.round(num(v.seed, 1));
  const style = dashOf(v.lineStyle, paints.width);
  const round = v.lineStyle === "dotted";
  const groups: Group[] = [];
  const byKey = new Map<string, Group>();
  // A drawing that doesn't shuffle is the same in each tile: built once.
  const same = v.vary === true ? null : drawingShapes(kind, v, seed);
  for (const tile of tilesOf(v, ctx)) {
    const shapes = same ?? drawingShapes(kind, v, seed + tile.index * 7);
    const place = placerOf(v, kind, tile);
    const clip = v.clip === false ? null : tile.index;
    for (const shape of shapes) {
      const { key, look } = lookOf(
        shape,
        paints,
        style,
        clip,
        round,
        place.unit
      );
      const d = pathOf(shape, place);
      // A see-through fill keeps its own path, so overlaps show as on the card.
      const had = look.fillOpacity < 1 ? undefined : byKey.get(key);
      if (had) {
        had.d += d;
        continue;
      }
      const group: Group = { ...look, d };
      groups.push(group);
      byKey.set(key, group);
    }
  }
  return groups;
};

const fillAttrs = (g: Group) => {
  if (!g.fill) {
    return 'fill="none"';
  }
  const opacity =
    g.fillOpacity < 1 ? ` fill-opacity="${r2(g.fillOpacity)}"` : "";
  return `fill="${g.fill}"${opacity}`;
};

const strokeAttrs = (g: Group) => {
  if (!g.stroke) {
    return "";
  }
  const dash = g.dash ? ` stroke-dasharray="${g.dash}"` : "";
  const cap = g.round ? ' stroke-linecap="round"' : "";
  return ` stroke="${g.stroke}" stroke-width="${r2(g.width)}"${dash}${cap}`;
};

const groupSvg = (g: Group) =>
  `<path d="${g.d}" ${fillAttrs(g)}${strokeAttrs(g)}/>`;

/** The SVG: a ground, then each tile's paths in that tile's crop. */
export const brandDrawingSvg = (
  v: StudioValues,
  ctx: RenderContext
): string => {
  const ground = groundOf(v, ctx);
  const back = ground
    ? `<rect width="${ctx.width}" height="${ctx.height}" fill="${ground}"/>`
    : "";
  const groups = groupsOf(v, ctx);
  const tiles = new Map(tilesOf(v, ctx).map((t) => [t.index, t]));
  const clips = [...new Set(groups.map((g) => g.clip))].flatMap((i) => {
    const t = i === null ? undefined : tiles.get(i);
    return t
      ? [
          `<clipPath id="bd-tile-${i}"><rect x="${r2(t.x)}" y="${r2(t.y)}" width="${r2(t.w)}" height="${r2(t.h)}"/></clipPath>`,
        ]
      : [];
  });
  let body = "";
  let open: number | null = null;
  for (const g of groups) {
    if (g.clip !== open) {
      body += open === null ? "" : "</g>";
      body += g.clip === null ? "" : `<g clip-path="url(#bd-tile-${g.clip})">`;
      open = g.clip;
    }
    body += groupSvg(g);
  }
  body += open === null ? "" : "</g>";
  const defs = clips.length > 0 ? `<defs>${clips.join("")}</defs>` : "";
  return svgDoc(ctx.width, ctx.height, back + defs + body);
};

/** The same picture on a canvas of any size: the live preview. */
const drawBrandDrawing = (
  g: CanvasRenderingContext2D,
  v: StudioValues,
  ctx: RenderContext
) => {
  const { height, width } = g.canvas;
  const tiles = new Map(tilesOf(v, ctx).map((t) => [t.index, t]));
  g.save();
  g.clearRect(0, 0, width, height);
  g.scale(width / ctx.width, height / ctx.height);
  const ground = groundOf(v, ctx);
  if (ground) {
    g.fillStyle = ground;
    g.fillRect(0, 0, ctx.width, ctx.height);
  }
  for (const group of groupsOf(v, ctx)) {
    g.save();
    const tile = group.clip === null ? undefined : tiles.get(group.clip);
    if (tile) {
      g.beginPath();
      g.rect(tile.x, tile.y, tile.w, tile.h);
      g.clip();
    }
    const path = new Path2D(group.d);
    if (group.fill) {
      g.globalAlpha = group.fillOpacity;
      g.fillStyle = group.fill;
      g.fill(path);
      g.globalAlpha = 1;
    }
    if (group.stroke) {
      g.strokeStyle = group.stroke;
      g.lineWidth = group.width;
      g.lineCap = group.round ? "round" : "butt";
      g.setLineDash(group.dash ? group.dash.split(" ").map(Number) : []);
      g.stroke(path);
    }
    g.restore();
  }
  g.restore();
};

/** The drawing's name, for a saved drawing and a file. */
export const brandDrawingName = (v: StudioValues): string =>
  DRAWINGS.find((d) => d.value === drawingKindOf(v.drawing))?.label ??
  "Flow Lines";

export const brandDrawingsTool: ImageTool = {
  blurb:
    "Every drawing the Data Card makes, from its own drawing code so they match the site: the guide's seven (Flow Lines, Dot Grid, Network, Layers, Bubbles, Steps, Target) with every number as a setting, and the rest, Rings to Cloud and Barcode, from Numbers and Amount. Repeat it as tiles, size and turn it, then copy the SVG or save it to the brand kit.",
  draw: drawBrandDrawing,
  id: "brand-drawings",
  kind: "image",
  looks: [
    ...DRAWINGS.filter((d) => d.meaning).map((d) => ({
      name: `${d.label}, as on the card`,
      values: { drawing: d.value },
    })),
    {
      name: "Flow Lines wallpaper",
      values: { cols: 4, drawing: "flow", rows: 4, vary: true },
    },
    {
      name: "Dot Grid band, scattered",
      values: {
        cols: 6,
        dotsFilled: 25,
        dotsOrder: "scattered",
        drawing: "dots",
        gap: 24,
        rows: 1,
        vary: true,
      },
    },
    {
      name: "Network, brick repeat",
      values: {
        cols: 3,
        drawing: "network",
        rows: 3,
        stagger: "rows",
        vary: true,
      },
    },
    {
      name: "Target, half drop",
      values: { cols: 5, drawing: "target", rows: 4, stagger: "columns" },
    },
    {
      name: "Layers, every other upside down",
      values: { cols: 4, drawing: "layers", flip: "down", rows: 2 },
    },
    {
      name: "Cloud, from the bottom",
      values: { cardAmount: 12, drawing: "cloud", fit: "fill" },
    },
    {
      name: "Donut, one share",
      values: { cardNumbers: "64", drawing: "donut" },
    },
    {
      name: "Arc Tiles wallpaper",
      values: { cardAmount: 8, drawing: "tiles" },
    },
  ],
  name: "Brand Drawings",
  params: BRAND_DRAWING_PARAMS,
  render: brandDrawingSvg,
  sections: BRAND_DRAWING_SECTIONS,
  vector: true,
};
