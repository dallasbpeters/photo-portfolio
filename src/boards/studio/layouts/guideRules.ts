import { contrast } from "./colorMath";
import { type Box, inkOn, pageTitle, runningHead } from "./guideParts";
import { photo, rect, said, setText } from "./layoutKit";
import type { Layout, LayoutKit } from "./layoutTool";
import { raw } from "./tape";

/**
 * Two pages most brand books carry and this set lacked: the logo's misuses,
 * a grid of what not to do, each crossed out; and a closing page, dark, with
 * a large thank-you and how to get in touch.
 */

const linesOf = (text: string): string[] =>
  text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

/** "Wrong" is a state, so it gets the one color that means it. */
const WRONG = "#c8352e";
/** A ground no brand would pick, to show the logo off its palette. */
const OFF_PALETTE = "#e94fd0";

/** The no sign: a ring and a slash, top right of a cell. */
const noSign = (k: LayoutKit, cell: Box): string => {
  const r = k.u * 2.2;
  const cx = cell.x + cell.w - r - k.u * 1.6;
  const cy = cell.y + r + k.u * 1.6;
  const s = Math.max(1.5, k.u * 0.45);
  const d = r * 0.7;
  return raw(
    `<g fill="none" stroke="${WRONG}" stroke-width="${s}" stroke-linecap="round"><circle cx="${cx}" cy="${cy}" r="${r}"/><line x1="${cx - d}" y1="${cy + d}" x2="${cx + d}" y2="${cy - d}"/></g>`
  );
};

/** The logo centered in a box, at a share of the box's short side. */
const logoIn = (
  k: LayoutKit,
  box: Box,
  share: number,
  fit: "contain" | "cover" = "contain",
  ground = k.c.ground
): string => {
  const side = Math.min(box.w, box.h) * share;
  return photo(
    k.image,
    {
      h: side,
      w: side,
      x: box.x + (box.w - side) / 2,
      y: box.y + (box.h - side) / 2,
    },
    inkOn(ground),
    "rect",
    0,
    fit
  );
};

type Misuse = (k: LayoutKit, art: Box) => string;

/** Each misuse, drawn in its cell's picture area. */
const MISUSES: Misuse[] = [
  // Cropped: the logo cut by a box too narrow for it.
  (k, a) => {
    const w = Math.min(a.w, a.h) * 0.3;
    const h = Math.min(a.w, a.h) * 0.6;
    return (
      rect(a.x, a.y, a.w, a.h, k.c.ground) +
      photo(
        k.image,
        { h, w, x: a.x + (a.w - w) / 2, y: a.y + (a.h - h) / 2 },
        k.c.muted,
        "rect",
        0,
        "cover"
      )
    );
  },
  // Too small to read.
  (k, a) => rect(a.x, a.y, a.w, a.h, k.c.ground) + logoIn(k, a, 0.12),
  // On a busy picture: the second photo when there is one.
  (k, a) => {
    const [, busy] = k.photos;
    const ground = busy
      ? photo(busy.picture, a, k.c.muted, "rect", 0, "cover", busy.slot)
      : rect(a.x, a.y, a.w, a.h, k.c.muted) +
        raw(
          `<g stroke="${k.c.ground}" stroke-width="${k.u * 0.8}" opacity="0.6">${Array.from(
            { length: 14 },
            (_, i) =>
              `<line x1="${a.x + (i - 4) * a.w * 0.12}" y1="${a.y + a.h}" x2="${a.x + (i - 4) * a.w * 0.12 + a.h}" y2="${a.y}"/>`
          ).join("")}</g>`
        );
    return ground + logoIn(k, a, 0.5);
  },
  // On a color outside the palette.
  (k, a) =>
    rect(a.x, a.y, a.w, a.h, OFF_PALETTE) +
    logoIn(k, a, 0.5, "contain", OFF_PALETTE),
  // Crowded: words pressed right up against it.
  (k, a) => {
    const side = Math.min(a.w, a.h) * 0.4;
    const x = a.x + a.w * 0.12;
    const y = a.y + (a.h - side) / 2;
    const words = setText(k.head, said(k.v, "headline") || "Our news", {
      fill: k.c.head ?? k.c.ink,
      maxLines: 2,
      size: side * 0.42,
      w: a.x + a.w - (x + side) - k.u,
      x: x + side + k.u * 0.4,
      y: y + side * 0.08,
    });
    return (
      rect(a.x, a.y, a.w, a.h, k.c.ground) +
      photo(
        k.image,
        { h: side, w: side, x, y },
        k.c.muted,
        "rect",
        0,
        "contain"
      ) +
      words.svg
    );
  },
  // Boxed in: a keyline drawn tight round it.
  (k, a) => {
    const side = Math.min(a.w, a.h) * 0.5;
    const x = a.x + (a.w - side) / 2;
    const y = a.y + (a.h - side) / 2;
    return (
      rect(a.x, a.y, a.w, a.h, k.c.ground) +
      raw(
        `<rect x="${x}" y="${y}" width="${side}" height="${side}" fill="none" stroke="${k.c.ink}" stroke-width="${Math.max(1.5, k.u * 0.5)}"/>`
      ) +
      logoIn(k, a, 0.42)
    );
  },
];

const MISUSE_CAPTIONS = [
  "Don't crop it",
  "Don't set it too small",
  "Don't set it on a busy picture",
  "Don't use off-palette colors",
  "Don't crowd it",
  "Don't box it in",
];

/**
 * What not to do with the logo: six cells, each crossed out and captioned.
 * Wide, the words take a column on the left and the grid the rest.
 */
const misusePage = (k: LayoutKit): string => {
  const { c, m, u, W, H } = k;
  const wordsW = k.wide ? W * 0.26 : W - m * 2;
  const head = runningHead(k, m, m, wordsW);
  const titleY = m + (head.h ? head.h + u * 2 : 0);
  const title = pageTitle(
    k,
    { h: k.wide ? H * 0.4 : H * 0.14, w: wordsW, x: m, y: titleY },
    u * 7
  );
  const grid: Box = k.wide
    ? { h: H - m * 2, w: W - m * 3 - wordsW, x: m * 2 + wordsW, y: m }
    : {
        h: H - m - (titleY + title.h + u * 5),
        w: W - m * 2,
        x: m,
        y: titleY + title.h + u * 5,
      };
  const cols = k.wide ? 3 : 2;
  const rows = Math.ceil(MISUSES.length / cols);
  const gap = u * 2.4;
  const captionH = u * 6;
  const cellW = (grid.w - gap * (cols - 1)) / cols;
  const cellH = (grid.h - gap * (rows - 1)) / rows;
  const typed = linesOf(said(k.v, "body"));
  const cells = MISUSES.map((draw, i) => {
    const cell = {
      h: cellH,
      w: cellW,
      x: grid.x + (i % cols) * (cellW + gap),
      y: grid.y + Math.floor(i / cols) * (cellH + gap),
    };
    const art = { ...cell, h: cellH - captionH };
    const edge = raw(
      `<rect x="${art.x}" y="${art.y}" width="${art.w}" height="${art.h}" fill="none" stroke="${c.muted}" stroke-opacity="0.35" stroke-width="1"/>`
    );
    const caption = setText(k.body, typed[i] ?? MISUSE_CAPTIONS[i] ?? "", {
      fill: c.text ?? c.muted,
      maxLines: 2,
      size: u * 2.3,
      w: cellW,
      x: cell.x,
      y: art.y + art.h + u * 1.2,
    });
    return draw(k, art) + edge + noSign(k, art) + caption.svg;
  }).join("");
  return rect(0, 0, W, H, c.ground) + head.svg + title.svg + cells;
};

/** The ground the closing page is set on: the brand's darkest. */
const darkOf = (k: LayoutKit): string => {
  const { c } = k;
  return contrast("#ffffff", c.ink) > contrast("#ffffff", c.ground)
    ? c.ink
    : c.ground;
};

/**
 * The last page: dark, a large thank-you low on the left in capitals, the
 * logo in the corner, and how to get in touch in a column on the right.
 */
const closing = (k: LayoutKit): string => {
  const { c, m, u, W, H } = k;
  const ground = darkOf(k);
  const ink = inkOn(ground);
  const lit = contrast(c.accent, ground) >= 3 ? c.accent : ink;
  const logoSide = u * 10;
  const logo = photo(
    k.image,
    { h: logoSide, w: logoSide, x: m, y: m },
    ink,
    "rect",
    0,
    "contain"
  );
  const contactW = k.wide ? W * 0.3 : W - m * 2;
  const contactX = k.wide ? W - m - contactW : m;
  const lines = linesOf(said(k.v, "body"));
  const contactH = lines.length * u * 3.6;
  const contactY = k.wide ? H - m - contactH : m + logoSide + u * 6;
  const contact = lines
    .map(
      (line, i) =>
        setText(k.body, line, {
          fill: ink,
          maxLines: 1,
          size: u * 2.6,
          w: contactW,
          x: contactX,
          y: contactY + i * u * 3.6,
        }).svg
    )
    .join("");
  const thanksW = k.wide ? W - m * 3 - contactW : W - m * 2;
  const size = u * (k.wide ? 16 : 13);
  const probe = setText(k.head, said(k.v, "headline"), {
    fill: lit,
    keep: true,
    lead: 0.88,
    maxH: H * 0.5,
    size,
    track: -0.02,
    upper: true,
    w: thanksW,
    x: m,
    y: 0,
  });
  const thanks = setText(k.head, said(k.v, "headline"), {
    fill: lit,
    keep: true,
    lead: 0.88,
    maxH: H * 0.5,
    size,
    track: -0.02,
    upper: true,
    w: thanksW,
    x: m,
    y: H - m - probe.h,
  });
  const kicker = setText(k.body, said(k.v, "kicker"), {
    fill: ink,
    maxLines: 1,
    size: u * 2.4,
    track: 0.14,
    upper: true,
    w: thanksW,
    x: m,
    y: H - m - probe.h - u * 5,
  });
  return rect(0, 0, W, H, ground) + logo + kicker.svg + thanks.svg + contact;
};

export const RULE_LAYOUTS: Layout[] = [
  {
    brand: () => ({ body: null, headline: null }),
    draw: misusePage,
    id: "guide-misuse",
    label: "Logo misuse",
    picture: "logo",
    words: {
      body: MISUSE_CAPTIONS.join("\n"),
      headline: "What not to do",
      kicker: "01 · Logo",
    },
  },
  {
    brand: (b) => ({
      body: [b.site, b.name].filter(Boolean).join("\n") || null,
      headline: null,
      kicker: null,
    }),
    draw: closing,
    id: "guide-closing",
    label: "Closing page",
    picture: "logo",
    words: {
      body: "hello@northlight.studio\nnorthlight.studio\n@northlightstudio",
      headline: "Thank you",
      kicker: "Questions about the brand",
    },
  },
];
