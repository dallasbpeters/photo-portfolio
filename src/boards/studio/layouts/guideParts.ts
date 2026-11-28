import { parseFontRef } from "../../../../config/fontRef";
import type { NamedColor } from "./brandCopy";
import { contrast } from "./colorMath";
import { photo, rect, said, setText } from "./layoutKit";
import type { LayoutKit } from "./layoutTool";
import { raw, stacked } from "./tape";

/**
 * The parts brand guideline pages are made of: the color grid (swatches
 * touching, square-cornered, each with its name and values), the page's
 * running heads, and a logo set in a tile with its clear space marked.
 */

export interface Box {
  h: number;
  w: number;
  x: number;
  y: number;
}

/** More than this and a swatch is too small to label. */
const MAX_SWATCHES = 24;
const HEX6 = /^#[\da-f]{6}$/i;
/** A face reference's source prefix, such as "g:". */
const FACE_SOURCE = /^[a-z]:/;
const WHITE = "#ffffff";
/** How much bigger a display title is set than the page's own. */
const DISPLAY_SCALE = 1.8;
const BLACK = "#111111";

/** The kit's colors by name; the palette, numbered, when there is no kit. */
export const guideColors = (k: LayoutKit): NamedColor[] => {
  const named = (k.brand?.colors ?? []).filter((c) => HEX6.test(c.value));
  const list = named.length
    ? named
    : k.palette
        .filter((c) => HEX6.test(c))
        .map((value, i) => ({ name: `Color ${i + 1}`, value }));
  const seen = new Set<string>();
  return list
    .filter((c) => {
      const key = c.value.toLowerCase();
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    })
    .slice(0, MAX_SWATCHES);
};

/** White or near-black, whichever reads harder on a color. */
export const inkOn = (color: string): string =>
  contrast(WHITE, color) >= contrast(BLACK, color) ? WHITE : BLACK;

/** The share of a split page the picture takes. */
export const splitShare = (k: LayoutKit) => (k.wide ? 0.5 : 0.44);

/** The small line over a page's title: its number and section. */
export const runningHead = (k: LayoutKit, x: number, y: number, w: number) =>
  setText(k.body, said(k.v, "kicker"), {
    fill: k.c.kicker ?? k.c.accent,
    maxLines: 1,
    size: k.u * 2.6,
    track: 0.14,
    upper: true,
    w,
    x,
    y,
  });

/** The page's title: kept, brought down to fit rather than dropped. */
export const pageTitle = (
  k: LayoutKit,
  box: Box,
  size: number,
  align: "left" | "right" = "left"
) =>
  setText(k.head, said(k.v, "headline"), {
    align,
    fill: k.c.head ?? k.c.ink,
    keep: true,
    ...(k.v.titleStyle === "display"
      ? { lead: 0.88, size: size * DISPLAY_SCALE, track: -0.02, upper: true }
      : { lead: 1.02, size }),
    maxH: box.h,
    w: box.w,
    x: box.x,
    y: box.y,
  });

/** The words under a title, set to read: dropped if there's no room. */
export const pageBody = (k: LayoutKit, box: Box, align?: "left" | "right") =>
  setText(k.body, said(k.v, "body"), {
    align,
    fill: k.c.text ?? k.c.muted,
    lead: 1.45,
    maxH: box.h,
    size: k.u * 2.8,
    w: box.w,
    x: box.x,
    y: box.y,
  });

/** The foot of a page: the brand's site, a hairline over it. */
export const folio = (k: LayoutKit, box: Box) => {
  const size = k.u * 2.2;
  const rule = rect(box.x, box.y, box.w, Math.max(1, k.u * 0.15), k.c.muted);
  const site = setText(k.body, said(k.v, "handle"), {
    fill: k.c.muted,
    maxLines: 1,
    size,
    track: 0.08,
    upper: true,
    w: box.w,
    x: box.x,
    y: box.y + k.u * 1.6,
  });
  return rule + site.svg;
};

/**
 * The logo in a tile of color, fitted with clear space around it, and the
 * clear space drawn as a dashed box on the first tile.
 */
export const logoTile = (
  k: LayoutKit,
  tile: Box,
  ground: string,
  marked: boolean
) => {
  // Half the tile by default; the Logo size setting takes it up or down.
  const side = Math.min(tile.w, tile.h) * Math.min(0.9, 0.5 * logoScaleOf(k.v));
  const logo = {
    h: side,
    w: side,
    x: tile.x + (tile.w - side) / 2,
    y: tile.y + (tile.h - side) / 2,
  };
  const gap = side * 0.18;
  const dash = Math.max(2, k.u * 0.8);
  const space = marked
    ? raw(
        `<rect x="${logo.x - gap}" y="${logo.y - gap}" width="${side + gap * 2}" height="${side + gap * 2}" fill="none" stroke="${inkOn(ground)}" stroke-opacity="0.45" stroke-width="${Math.max(1, k.u * 0.15)}" stroke-dasharray="${dash} ${dash}"/>`
      )
    : "";
  return (
    rect(tile.x, tile.y, tile.w, tile.h, ground) +
    space +
    photo(k.image, logo, inkOn(ground), "rect", 0, "contain")
  );
};

/** A face's name, less where it loads from ("g:Bebas Neue" → "Bebas Neue"). */
export const faceName = (ref: unknown): string => {
  const named = String(ref || "DM Sans");
  // A ref says where the face comes from ("f:slug:Family"): show the family.
  return parseFontRef(named)?.family ?? named.replace(FACE_SOURCE, "");
};

/** The Logo size setting as a multiple: 1 is the page's own size. */
export const logoScaleOf = (v: Record<string, unknown>): number => {
  const n = Number(v.logoScale);
  return Number.isFinite(n) && n > 0 ? Math.min(3, Math.max(0.25, n / 100)) : 1;
};

/** Words in a column: running head, title, body, folio at the foot. */
export const column = (k: LayoutKit, box: Box, titleSize: number) => {
  const { u } = k;
  const head = runningHead(k, box.x, box.y, box.w);
  const titleY = box.y + (head.h ? head.h + u * 3 : 0);
  const footY = box.y + box.h - u * 5;
  const title = pageTitle(
    k,
    { h: (footY - titleY) * 0.42, w: box.w, x: box.x, y: titleY },
    titleSize
  );
  const bodyY = titleY + title.h + u * 4;
  const body = pageBody(k, {
    h: footY - u * 4 - bodyY,
    w: box.w,
    x: box.x,
    y: bodyY,
  });
  // On a frame the head, title and words are one auto-layout column.
  return (
    stacked(box, u * 3.5, () => head.svg + title.svg + body.svg) +
    folio(k, { h: 0, w: box.w, x: box.x, y: footY })
  );
};
