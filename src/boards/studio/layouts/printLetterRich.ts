import type { Font } from "opentype.js";
import {
  type Block,
  blocksOf,
  isRich,
  markerOf,
} from "../../../../config/richText";
import { outlineFontFor, outlineFontReady } from "../generators/vectorType";
import type { StudioValues } from "../types";
import { controlledStyle, controlsOf, spacedHeight } from "./fontControls";
import type { SetText } from "./layoutKit";
import { raw } from "./tape";

/**
 * A letter with formatting (config/richText.ts, as the Tiptap editor writes
 * it): bold, italic, links, and bulleted and numbered lists, set as outlines
 * so it prints the same as the plain letter does.
 *
 * Bold is the body face at 700 when that face is loaded, else the body face
 * thickened; italic is the face slanted, as the outline faces have no italic.
 * A plain letter never comes here: it is set exactly as it always was.
 */

/** The weight a bold run is drawn in. */
const BOLD = 700;
/** How far an italic run leans, in degrees. */
const SLANT = -11;
const SHRINK = 0.92;
const GIVE_UP = 0.5;
const TOKENS = /\s+|\S+/g;

interface Faces {
  bold: Font | null;
  regular: Font;
  track: number;
}

interface Piece {
  bold: boolean;
  italic: boolean;
  link: boolean;
  space: boolean;
  text: string;
  w: number;
}

interface Line {
  indent: number;
  marker: string;
  pieces: Piece[];
}

interface Box {
  fill: string;
  lead: number;
  maxH: number;
  size: number;
  w: number;
  x: number;
  y: number;
}

/** The body face's family, as the layouts pick it. */
const familyOf = (v: StudioValues, brandFace: string | undefined) =>
  String(v.bodyFont || brandFace || "DM Sans");

/** Waits for the bold face a formatted letter uses, so a file has it. */
export const richFacesReady = async (
  v: StudioValues,
  brandFace: string | undefined
): Promise<void> => {
  if (isRich(String(v.kicker ?? ""))) {
    await outlineFontReady(familyOf(v, brandFace), BOLD);
  }
};

const facesOf = (
  regular: Font,
  v: StudioValues,
  brandFace: string | undefined
): Faces => ({
  bold: outlineFontFor(familyOf(v, brandFace), BOLD),
  regular,
  track: controlsOf(regular).track ?? 0,
});

const fontOf = (faces: Faces, bold: boolean) =>
  bold && faces.bold ? faces.bold : faces.regular;

const piecesOf = (block: Block, faces: Faces, size: number): Piece[] =>
  block.runs.flatMap((r) =>
    [...r.text.matchAll(TOKENS)].map(([text]) => ({
      bold: r.bold,
      italic: r.italic,
      link: Boolean(r.href),
      space: !text.trim(),
      text,
      w: fontOf(faces, r.bold).getAdvanceWidth(text, size, {
        letterSpacing: faces.track,
      }),
    }))
  );

/** Pieces broken into rows no wider than `room`; a row's ends lose spaces. */
const rowsOf = (pieces: Piece[], room: number): Piece[][] => {
  const rows: Piece[][] = [];
  let row: Piece[] = [];
  let used = 0;
  for (const p of pieces) {
    if (p.space && row.length === 0) {
      continue;
    }
    if (!p.space && row.length > 0 && used + p.w > room) {
      rows.push(row);
      row = [];
      used = 0;
    }
    row.push(p);
    used += p.w;
  }
  rows.push(row);
  for (const r of rows) {
    while (r.at(-1)?.space) {
      r.pop();
    }
  }
  return rows;
};

const linesAt = (text: string, faces: Faces, size: number, w: number) =>
  blocksOf(text).flatMap((block): Line[] => {
    const marker = markerOf(block);
    const indent = marker ? size * 1.3 : 0;
    return rowsOf(piecesOf(block, faces, size), Math.max(1, w - indent)).map(
      (pieces, i) => ({ indent, marker: i === 0 ? marker : "", pieces })
    );
  });

const r1 = (n: number) => Math.round(n * 10) / 10;

/** One line's paths: upright words together, slanted ones each on their own. */
const drawLine = (
  line: Line,
  faces: Faces,
  at: { fill: string; size: number; x: number; y: number }
): { flat: string; extra: string } => {
  const { fill, size, y } = at;
  const opts = { letterSpacing: faces.track };
  let flat = line.marker
    ? faces.regular.getPath(line.marker, at.x, y, size, opts).toPathData(1)
    : "";
  let extra = "";
  let x = at.x + line.indent;
  for (const p of line.pieces) {
    if (!p.space) {
      const d = fontOf(faces, p.bold).getPath(p.text, x, y, size, opts);
      const data = d.toPathData(1);
      // A bold the face has no file for is drawn thicker instead.
      const thick =
        p.bold && !faces.bold
          ? ` stroke="${fill}" stroke-width="${r1(size * 0.035)}" stroke-linejoin="round"`
          : "";
      if (p.italic) {
        extra += `<path d="${data}" fill="${fill}"${thick} transform="translate(${r1(x)} ${r1(y)}) skewX(${SLANT}) translate(${r1(-x)} ${r1(-y)})"/>`;
      } else if (thick) {
        extra += `<path d="${data}" fill="${fill}"${thick}/>`;
      } else {
        flat += data;
      }
    }
    if (p.link) {
      extra += `<rect x="${r1(x)}" y="${r1(y + size * 0.12)}" width="${r1(p.w)}" height="${r1(Math.max(1, size * 0.05))}" fill="${fill}"/>`;
    }
    x += p.w;
  }
  return { extra, flat };
};

/**
 * The formatted letter set into its box: brought down in size, as a plain
 * letter is, until it fits the height, and past half its size cut to the
 * lines that fit.
 */
export const setRichLetter = (
  regular: Font | null,
  text: string,
  box: Box,
  v: StudioValues,
  brandFace: string | undefined
): SetText => {
  if (!(regular && text.trim())) {
    return { h: 0, size: 0, svg: "" };
  }
  const faces = facesOf(regular, v, brandFace);
  // The Type section's settings for the body face, as a plain letter has.
  const style = controlledStyle(regular, { ...box, align: "left" as const });
  const { lead, w, x } = style;
  const ascentAt = (at: number) => (regular.ascender / regular.unitsPerEm) * at;
  const descentAt = (at: number) =>
    (-regular.descender / regular.unitsPerEm) * at;
  const heightOf = (count: number, at: number) =>
    (count - 1) * at * lead + ascentAt(at) + descentAt(at);
  const floor = style.exact ? style.size : style.size * GIVE_UP;
  let { size } = style;
  let lines = linesAt(text, faces, size, w);
  while (heightOf(lines.length, size) > box.maxH && size > floor) {
    size = Math.max(floor, size * SHRINK);
    lines = linesAt(text, faces, size, w);
  }
  const room = box.maxH - ascentAt(size) - descentAt(size);
  const shown = lines.slice(
    0,
    Math.max(1, Math.floor(room / (size * lead)) + 1)
  );
  let flat = "";
  let extra = "";
  for (const [i, line] of shown.entries()) {
    const drawn = drawLine(line, faces, {
      fill: box.fill,
      size,
      x,
      y: box.y + ascentAt(size) + i * size * lead,
    });
    flat += drawn.flat;
    extra += drawn.extra;
  }
  const svg = `${flat ? `<path d="${flat}" fill="${box.fill}"/>` : ""}${extra}`;
  return {
    h: spacedHeight(regular, heightOf(shown.length, size)),
    size,
    svg: raw(svg),
  };
};
