import type { ImageTool, StudioValues } from "../types";
import { contoursTool } from "./contours";
import type { Art, Sheet } from "./coverArt";
import { dealt } from "./coverDeal";
import { bands, blocks, hatching, swell } from "./coverFlat";
import { checklists, stacks, tables } from "./coverPaper";
import { halftoneTool } from "./halftone";
import { packingTool } from "./packing";
import { radialTool } from "./radial";
import { tilesTool } from "./tiles";

/**
 * The kinds of Cover Pattern: a full range, and none of them from a lab.
 *
 * Some are drawn for covers; the rest are the Studio's own pattern tools, set
 * to flat shapes in the cover's colors.
 */

export interface CoverType {
  draw: Art;
  id: string;
  name: string;
}

/** One of the Studio's tools, with settings for this picture. */
const from =
  (tool: ImageTool, settings: (sheet: Sheet) => StudioValues): Art =>
  (sheet) => {
    const defaults = Object.fromEntries(
      tool.params.flatMap((p) =>
        "default" in p && p.default !== undefined ? [[p.key, p.default]] : []
      )
    );
    const { colors, ...values } = settings(sheet);
    return tool.render(
      {
        ...defaults,
        bg: sheet.inks.ground,
        fill: true,
        seed: 1 + Math.floor(sheet.random() * 1e6),
        ...values,
      },
      {
        height: sheet.h,
        image: null,
        palette: String(colors ?? sheet.inks.sheet).split(","),
        width: sheet.w,
      }
    );
  };

/** Colors for a pattern of many parts: the accent is one in so many. */
const withAccent = ({ inks }: Sheet, times: number): string =>
  [
    ...Array.from({ length: times }, () => inks.solid.slice(0, 3)).flat(),
    inks.accent,
  ].join();

const plain = ({ inks }: Sheet): string => inks.solid.slice(0, 3).join();

/** How many across: fewer as the scale grows. */
const many = ({ h, scale, w }: Sheet, usual: number): number =>
  Math.max(2, Math.round((usual * (w / Math.min(w, h))) / 1.78 / scale));

const corner = (random: () => number) => ({
  cx: random() < 0.5 ? 0 : 100,
  cy: random() < 0.5 ? 0 : 100,
});

/** In the order they are picked from: paper, lines, grids, dots, round. */
export const COVER_TYPES: readonly CoverType[] = [
  { draw: stacks, id: "stacks", name: "Paper stacks" },
  { draw: tables, id: "tables", name: "Results tables" },
  { draw: checklists, id: "checklists", name: "Checklists" },
  {
    draw: dealt("pages", { across: 5, fill: 1, large: [2, 2, 2, 2, 2] }),
    id: "pages",
    name: "Pages",
  },
  { draw: bands, id: "bands", name: "Bands" },
  {
    draw: from(contoursTool, (sheet) => {
      const { random, scale } = sheet;
      return {
        colorBy: "bands",
        colors: withAccent(sheet, 1),
        cx: 15 + random() * 70,
        cy: 15 + random() * 70,
        every: 1000,
        levels: Math.round(20 / scale),
        rings: 45,
        scale: 62,
        weight: 6,
      };
    }),
    id: "contours",
    name: "Contours",
  },
  { draw: hatching, id: "hatching", name: "Hatching" },
  {
    draw: from(tilesTool, (sheet) => ({
      cells: many(sheet, 11),
      colors: sheet.inks.sheet,
      mode: "arcs",
      weight: 34,
    })),
    id: "paths",
    name: "Winding path",
  },
  {
    draw: from(tilesTool, (sheet) => ({
      cells: many(sheet, 8),
      colors: withAccent(sheet, 3),
      mode: "quarters",
    })),
    id: "quarters",
    name: "Quarter circles",
  },
  {
    draw: from(tilesTool, (sheet) => ({
      cells: many(sheet, 9),
      colors: withAccent(sheet, 3),
      mode: "triangles",
    })),
    id: "triangles",
    name: "Triangles",
  },
  { draw: swell, id: "swell", name: "Checks" },
  { draw: blocks, id: "blocks", name: "Blocks" },
  {
    draw: from(halftoneTool, (sheet) => {
      const { inks, random } = sheet;
      const at = corner(random);
      return {
        angle: 45,
        columns: many(sheet, 30),
        contrast: 70,
        fieldX: at.cx,
        fieldY: at.cy,
        ink: inks.sheet,
        source: "radial",
      };
    }),
    id: "halftone",
    name: "Halftone",
  },
  {
    draw: from(halftoneTool, (sheet) => {
      const { inks, random } = sheet;
      return {
        angle: 45,
        columns: many(sheet, 36),
        fieldAngle: Math.floor(random() * 4) * 45,
        ink: inks.solid[1] ?? inks.accent,
        source: "waves",
        waveCount: 2,
      };
    }),
    id: "ripples",
    name: "Dot waves",
  },
  {
    draw: from(packingTool, (sheet) => ({
      colors: withAccent(sheet, 3),
      count: Math.round(420 / sheet.scale ** 2),
      gap: 1,
      largest: 32,
      shape: "discs",
      smallest: 2 * sheet.scale,
    })),
    id: "circles",
    name: "Circles",
  },
  {
    draw: from(radialTool, (sheet) => ({
      ...corner(sheet.random),
      colors: plain(sheet),
      count: Math.round(36 / sheet.scale),
      mode: "burst",
    })),
    id: "rays",
    name: "Rays",
  },
  {
    draw: from(radialTool, (sheet) => ({
      ...corner(sheet.random),
      colors: withAccent(sheet, 1),
      mode: "rings",
      rings: Math.round(11 / sheet.scale),
      width: 55,
    })),
    id: "rings",
    name: "Rings",
  },
  {
    draw: from(radialTool, (sheet) => ({
      colors: withAccent(sheet, 1),
      count: Math.round(14 / sheet.scale),
      cx: 30 + sheet.random() * 40,
      cy: 35 + sheet.random() * 30,
      mode: "petals",
      rings: 5,
    })),
    id: "petals",
    name: "Petals",
  },
  {
    draw: dealt("shapes", { across: 6, fill: 0.9, large: [4, 3, 2, 2, 2] }),
    id: "shapes",
    name: "Mixed shapes",
  },
];

const [FIRST_TYPE] = COVER_TYPES;

/**
 * The type these settings ask for. Patterns made before there were types say
 * which drawings they were dealt from: plain shapes, or a lab set that is gone.
 */
export const coverType = (values: StudioValues): CoverType => {
  const id =
    values.type ?? (values.drawings === "plain" ? "shapes" : undefined);
  return (
    COVER_TYPES.find((type) => type.id === id) ?? (FIRST_TYPE as CoverType)
  );
};
