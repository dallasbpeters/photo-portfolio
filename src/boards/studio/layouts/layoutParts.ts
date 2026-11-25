import { said, setText } from "./layoutKit";
import type { LayoutKit } from "./layoutTool";

/** Parts several layouts set the same way: the foot line, the small line, a text stack. */

/** The handle along the foot, and a short accent rule beside it. */
export const footer = (
  k: LayoutKit,
  ink = k.c.muted,
  align: "left" | "right" = "left"
) => {
  const size = k.u * 2.8;
  const y = k.H - k.m - size;
  const handle = setText(k.body, said(k.v, "handle"), {
    align,
    fill: ink,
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
 * colours and type, at whatever size the Studio is making. Everything is
 * vector except the picture, so it goes in as an SVG and stays editable as a
 * recipe: open it again and change the words.
 */

export const kicker = (
  k: LayoutKit,
  x: number,
  y: number,
  w: number,
  fill = k.c.accent
) =>
  setText(k.body, said(k.v, "kicker"), {
    fill: k.c.kicker ?? fill,
    maxLines: 2,
    size: k.u * 3,
    track: 0.12,
    upper: true,
    w,
    x,
    y,
  });

/** Text stacked from the top of a box: kicker, headline, body. */
export const stack = (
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
  const body = setText(k.body, said(k.v, "body"), {
    fill: k.c.text ?? c.muted,
    lead: 1.35,
    maxH: box.y + box.h - (headY + head.h + u * 3),
    size: u * 3.4,
    w: box.w,
    x: box.x,
    y: headY + head.h + u * 3,
  });
  return top.svg + head.svg + body.svg;
};
