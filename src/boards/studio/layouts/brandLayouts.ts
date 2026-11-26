import type { StudioValues } from "../types";
import { contrast, photo, rect, said, setText } from "./layoutKit";
import { type Layout, type LayoutKit, layoutsTool, pill } from "./layoutTool";
import {
  CARD_BACK,
  CARD_FRONT,
  cardBack,
  cardFront,
  LETTERHEAD,
  letterhead,
} from "./printLayouts";
import { PRINT_PARAMS, PRINT_SECTIONS } from "./printParams";
import { raw } from "./tape";

/**
 * Brand Layouts: the sheets a brand is handed over on (a brand board, a
 * business card, a letterhead, a logo lockup), set from the brand kit's
 * colors and type. The picture setting is the logo.
 */

const MAX_SWATCHES = 6;
/** Contrast with the ground under which a swatch needs an edge to show. */
const EDGE_BELOW = 1.3;

/** Whichever of the ground and the ink reads better on a color. */
const labelOn = (k: LayoutKit, color: string) =>
  contrast(k.c.ink, color) >= contrast(k.c.ground, color)
    ? k.c.ink
    : k.c.ground;

const swatches = (
  k: LayoutKit,
  box: { h: number; w: number; x: number; y: number }
) => {
  const colors = [...new Set(k.palette)].slice(0, MAX_SWATCHES);
  if (!colors.length) {
    return "";
  }
  const gap = k.u * 1.4;
  const w = (box.w - gap * (colors.length - 1)) / colors.length;
  return colors
    .map((color, i) => {
      const x = box.x + i * (w + gap);
      const label = setText(k.body, color.toUpperCase(), {
        fill: labelOn(k, color),
        maxLines: 1,
        size: k.u * 2.4,
        track: 0.04,
        w: w - k.u * 3,
        x: x + k.u * 1.5,
        y: box.y + box.h - k.u * 4.4,
      });
      // A swatch the color of the ground would vanish into it: edge it.
      const edge =
        contrast(color, k.c.ground) < EDGE_BELOW
          ? raw(
              `<rect x="${x}" y="${box.y}" width="${w}" height="${box.h}" fill="none" stroke="${k.c.muted}" stroke-width="${Math.max(1, k.u * 0.2)}"/>`
            )
          : "";
      return rect(x, box.y, w, box.h, color) + edge + label.svg;
    })
    .join("");
};

const fontName = (v: StudioValues, key: string) => String(v[key] || "DM Sans");

/** A banner-shaped board: the name on the left, the colors across the right. */
const wideBoard = (k: LayoutKit) => {
  const { c, m, u, W, H, v } = k;
  const half = W * 0.42;
  const name = setText(k.head, said(v, "headline"), {
    fill: k.c.head ?? c.ink,
    keep: true,
    lead: 1,
    maxH: H * 0.45,
    size: u * 11,
    w: half - m,
    x: m,
    y: m,
  });
  const tagline = setText(k.body, said(v, "body"), {
    fill: k.c.text ?? c.muted,
    maxH: H - m * 2 - name.h - u * 3,
    size: u * 3.4,
    w: half - m,
    x: m,
    y: m + name.h + u * 3,
  });
  const box = { h: H - m * 2, w: W - half - m * 2, x: half + m, y: m };
  return name.svg + tagline.svg + swatches(k, box);
};

const board: (k: LayoutKit) => string = (k) => {
  if (k.wide) {
    return wideBoard(k);
  }
  const { c, m, u, W, H, v } = k;
  const logo = u * 22;
  const mark = photo(
    k.image,
    { h: logo, w: logo, x: W - m - logo, y: m },
    c.accent,
    "rect",
    u * 2,
    "contain"
  );
  const name = setText(k.head, said(v, "headline"), {
    fill: k.c.head ?? c.ink,
    keep: true,
    lead: 1,
    maxH: logo,
    size: u * 11,
    w: W - m * 3 - logo,
    x: m,
    y: m,
  });
  const tagline = setText(k.body, said(v, "body"), {
    fill: k.c.text ?? c.muted,
    maxLines: 2,
    size: u * 3.4,
    w: W - m * 3 - logo,
    x: m,
    y: m + name.h + u * 3,
  });
  const typeY = m + Math.max(logo, name.h + u * 12) + u * 6;
  const col = (W - m * 3) / 2;
  const specimen = (x: number, font: LayoutKit["head"], label: string) =>
    setText(font, "Aa", { fill: c.ink, size: u * 16, w: col, x, y: typeY })
      .svg +
    setText(k.body, label, {
      fill: c.muted,
      maxLines: 1,
      size: u * 2.6,
      track: 0.1,
      upper: true,
      w: col,
      x,
      y: typeY + u * 18,
    }).svg;
  const typeH = u * 24;
  const rule = rect(m, typeY - u * 3, W - m * 2, Math.max(1, u * 0.2), c.muted);
  const swatchY = typeY + typeH + u * 4;
  return (
    mark +
    name.svg +
    tagline.svg +
    rule +
    specimen(m, k.head, `Headlines · ${fontName(v, "headFont")}`) +
    specimen(m * 2 + col, k.body, `Text · ${fontName(v, "bodyFont")}`) +
    swatches(k, { h: H - swatchY - m, w: W - m * 2, x: m, y: swatchY })
  );
};

const lockup: (k: LayoutKit) => string = (k) => {
  const { c, u, W, H, v } = k;
  const fullLogo = Math.min(W, H) * 0.3;
  const name = setText(k.head, said(v, "headline"), {
    align: "center",
    fill: k.c.head ?? c.ink,
    keep: true,
    maxLines: k.wide ? 1 : 2,
    size: u * 11,
    w: W * 0.8,
    x: W * 0.1,
    y: 0,
  });
  // The logo gives way on a short canvas so the name and tagline still fit.
  const logo = Math.max(0, Math.min(fullLogo, H - k.m * 2 - name.h - u * 16));
  const total = logo + u * 6 + name.h + u * 10;
  const top = (H - total) / 2;
  const mark = photo(
    k.image,
    { h: logo, w: logo, x: (W - logo) / 2, y: top },
    c.accent,
    "circle",
    0,
    "contain"
  );
  const placed = setText(k.head, said(v, "headline"), {
    align: "center",
    fill: k.c.head ?? c.ink,
    keep: true,
    maxLines: k.wide ? 1 : 2,
    size: u * 11,
    w: W * 0.8,
    x: W * 0.1,
    y: top + logo + u * 6,
  });
  const tagline = setText(k.body, said(v, "body"), {
    align: "center",
    fill: k.c.text ?? c.muted,
    maxLines: 2,
    size: u * 3.2,
    track: 0.12,
    upper: true,
    w: W * 0.8,
    x: W * 0.1,
    y: top + logo + u * 9 + placed.h,
  });
  const cta = said(v, "cta")
    ? pill(
        k,
        said(v, "cta"),
        W / 2 - u * 10,
        H - k.m - u * 8.2,
        c.accent,
        c.ground
      )
    : { svg: "" };
  return mark + placed.svg + tagline.svg + cta.svg;
};

export const BRAND_LAYOUTS: Layout[] = [
  {
    brand: (b) => ({ body: b.tagline, headline: b.name }),
    draw: board,
    id: "brand-board",
    label: "Brand board",
    picture: "logo",
    words: {
      body: "Fine-art landscape photography from the Upper Midwest.",
      headline: "Northlight Studio",
    },
  },
  {
    // The brand's person, never a sample name: a kit without one leaves the
    // line empty to type in.
    brand: (b) => ({
      body: b.tagline,
      handle: b.site,
      headline: b.contact?.name ?? "",
      kicker: b.contact?.title ?? "",
    }),
    draw: (k) => cardFront(k),
    id: CARD_FRONT,
    label: "Business card, front",
    picture: "logo",
    words: {
      body: "Photographs of the north",
      headline: "Avery Lund",
      kicker: "Photographer",
    },
  },
  {
    brand: (b) => ({
      body: b.tagline,
      handle: b.site,
      headline: b.contact?.company ?? b.name,
    }),
    draw: (k) => cardBack(k),
    id: CARD_BACK,
    label: "Business card, back",
    picture: "logo",
    words: {
      body: "Photographs of the north",
      headline: "Northlight Studio",
    },
  },
  {
    brand: (b) => ({
      handle: b.site,
      headline: b.contact?.company ?? b.name,
      kicker: null,
    }),
    draw: (k) => letterhead(k),
    id: LETTERHEAD,
    label: "Letterhead",
    picture: "logo",
    words: {
      headline: "Northlight Studio",
      kicker:
        "Dear Jordan,\n\nThank you for the commission. The prints are on their way and should arrive by Friday.\n\nWith thanks,\nAvery",
    },
  },
  {
    brand: (b) => ({ body: b.tagline, cta: null, headline: b.name }),
    draw: lockup,
    id: "lockup",
    label: "Logo lockup",
    picture: "logo",
    words: {
      body: "Photographs of the north",
      headline: "Northlight Studio",
    },
  },
];

export const brandLayoutsTool = layoutsTool({
  blurb:
    "Brand sheets from the kit's colors and type: a brand board, a business card front and back (3.5 × 2 in), a letterhead (Letter or A4), a logo lockup. The photo setting is the logo.",
  extraParams: PRINT_PARAMS,
  id: "brand-layouts",
  layouts: BRAND_LAYOUTS,
  name: "Brand Layouts",
  pictureLabel: "Logo",
  sections: PRINT_SECTIONS,
});
