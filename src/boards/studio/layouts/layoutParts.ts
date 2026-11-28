import { said, setText } from "./layoutKit";
import type { LayoutKit } from "./layoutTool";
import { quietly } from "./tape";

/** Parts several layouts set the same way: the foot line, the small line, a text stack. */

/** The handle along the foot, and a short accent rule beside it. */
export const footer = (
  k: LayoutKit,
  ink = k.c.muted,
  align: "left" | "right" = "left"
) => {
  const size = k.u * 2.8;
  const y = k.H - k.m - size;
  const handle = setText(k.small, said(k.v, "handle"), {
    align,
    // The Body text color, when one is picked, takes the foot line too.
    fill: k.c.text ?? ink,
    maxLines: 1,
    size,
    w: k.W - k.m * 2,
    x: k.m,
    y,
  });
  return handle.svg;
};

/**
 * Social Layouts: post layouts (a quote card, an announcement, a photo with a
 * caption, an event, a testimonial, a carousel cover) set in the brand's
 * colors and type, at whatever size the Studio is making. Everything is
 * vector except the picture, so it goes in as an SVG and stays editable as a
 * recipe: open it again and change the words.
 */

const OWN_HEX = /^#[\da-f]{6}(?:[\da-f]{2})?$/i;

/**
 * The shade laid over a photo so words read on it: black, or the
 * Background color when one is picked, since on a full-bleed photo the
 * shade is the only ground there is to color.
 */
export const shadeOf = (k: LayoutKit): string => {
  const own = k.v.bgColor;
  return typeof own === "string" && OWN_HEX.test(own) ? own : "#000000";
};

export const kicker = (
  k: LayoutKit,
  x: number,
  y: number,
  w: number,
  fill = k.c.accent
) =>
  setText(k.small, said(k.v, "kicker"), {
    fill: k.c.kicker ?? fill,
    maxLines: 2,
    size: k.u * 3,
    track: 0.12,
    upper: true,
    w,
    x,
    y,
  });

/** Text stacked down from `y`: kicker, headline, body. */
const stackAt = (
  k: LayoutKit,
  box: { h: number; w: number; x: number; y: number },
  headSize: number
) => {
  const { c, u } = k;
  const top = kicker(k, box.x, box.y, box.w);
  const headY = box.y + (top.h ? top.h + u * 3 : 0);
  const head = setText(k.head, said(k.v, "headline"), {
    fill: k.c.head ?? c.ink,
    keep: true,
    lead: 1.05,
    maxH: box.h - (headY - box.y) - u * 10,
    size: headSize,
    w: box.w,
    x: box.x,
    y: headY,
  });
  const bodyY = headY + head.h + (head.h ? u * 3 : 0);
  const body = setText(k.body, said(k.v, "body"), {
    fill: k.c.text ?? c.muted,
    lead: 1.35,
    maxH: box.y + box.h - bodyY,
    size: u * 3.4,
    w: box.w,
    x: box.x,
    y: bodyY,
  });
  return {
    h: bodyY + body.h - box.y,
    svg: top.svg + head.svg + body.svg,
  };
};

/**
 * Text stacked in a box: kicker, headline, body. At the top of the box, or
 * in its middle or at its foot when the Layout section says so.
 */
export const stack = (
  k: LayoutKit,
  box: { h: number; w: number; x: number; y: number },
  headSize: number
) => placed(k, box.y, box.h, (y) => stackAt(k, { ...box, y }, headSize)).svg;

/**
 * A block drawn down from the top of an area, moved to the middle or the
 * foot of the area by the Layout section's "Text position". It is measured
 * first without being recorded, then drawn where it goes.
 */
export const placed = (
  k: LayoutKit,
  y: number,
  h: number,
  draw: (y: number) => { h: number; svg: string }
): { h: number; svg: string } => placedAt(k, "top", y, h, draw);

const PLACES = new Set(["top", "middle", "bottom"]);

/**
 * A block with a place of its own in an area (`natural`: a coming-soon's
 * words in the middle, a cover's at the foot), moved to the top, middle or
 * foot when the Layout section's "Text position" says so.
 */
export const placedAt = (
  k: LayoutKit,
  natural: "bottom" | "middle" | "top",
  y: number,
  h: number,
  draw: (y: number) => { h: number; svg: string }
): { h: number; svg: string } => {
  const asked = String(k.v.textPos ?? "");
  const where = PLACES.has(asked) ? asked : natural;
  if (where === "top") {
    return draw(y);
  }
  const size = quietly(() => draw(y)).h;
  const room = Math.max(0, h - size);
  return draw(y + (where === "middle" ? room / 2 : room));
};
