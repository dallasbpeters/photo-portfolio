import { parseFontRef } from "../../../../config/fontRef";
import { colorsOf } from "../chosenColors";
import type { StudioParam } from "../types";
import { contrast, photo, rect, said, setText } from "./layoutKit";
import {
  DEFAULT_FACE,
  type Layout,
  type LayoutKit,
  layoutsTool,
  pill,
} from "./layoutTool";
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

/** The most colors a brand board lists. */
const MAX_SWATCHES = 16;
/** Contrast with the ground under which a swatch needs an edge to show. */
const EDGE_BELOW = 1.3;
/** A band's label, as a share of the band's height, at the most. */
const LABEL_SHARE = 0.42;

/** Whichever of the ground and the ink reads better on a color. */
const labelOn = (k: LayoutKit, color: string) =>
  contrast(k.c.ink, color) >= contrast(k.c.ground, color)
    ? k.c.ink
    : k.c.ground;

/** The colors a board shows: the ones picked for it, or the brand's. */
const shownColors = (k: LayoutKit): string[] => {
  const brand = [...new Set(k.palette)];
  return colorsOf(k.v.swatches, brand, MAX_SWATCHES).slice(0, MAX_SWATCHES);
};

/** A color's name in the brand kit, when it has one other than its hex. */
const nameOf = (k: LayoutKit, color: string): string => {
  const named = k.brand?.colors?.find(
    (c) => c.value === color.toLowerCase() && c.name !== c.value
  );
  return named?.name ?? "";
};

/**
 * The colors as bands, each the full width of the box, stacked to fill it:
 * its hex at the left, its name in the kit at the right.
 */
const swatches = (
  k: LayoutKit,
  box: { h: number; w: number; x: number; y: number }
) => {
  const colors = shownColors(k);
  if (!colors.length || box.h <= 0) {
    return "";
  }
  const h = box.h / colors.length;
  const size = Math.min(k.u * 2.6, h * LABEL_SHARE);
  const inset = Math.max(k.m, k.u * 3);
  return colors
    .map((color, i) => {
      const y = box.y + i * h;
      const fill = labelOn(k, color);
      const at = { maxLines: 1, size, track: 0.04, y: y + (h - size) / 2 };
      const hex = setText(k.body, color.toUpperCase(), {
        ...at,
        fill,
        w: box.w / 2 - inset,
        x: box.x + inset,
      });
      const name = setText(k.body, nameOf(k, color), {
        ...at,
        align: "right",
        fill,
        w: box.w / 2 - inset,
        x: box.x + box.w / 2,
      });
      // A band the color of the ground would vanish into it: edge it.
      const edge =
        contrast(color, k.c.ground) < EDGE_BELOW
          ? raw(
              `<rect x="${box.x}" y="${y}" width="${box.w}" height="${h}" fill="none" stroke="${k.c.muted}" stroke-width="${Math.max(1, k.u * 0.2)}"/>`
            )
          : "";
      // A hair taller than its share, so no seam of ground shows between.
      return rect(box.x, y, box.w, h + 0.5, color) + edge + hex.svg + name.svg;
    })
    .join("");
};

/** The family a font setting names: the picked one, or the brand's. */
export const fontName = (k: LayoutKit, role: "body" | "head"): string => {
  const picked = role === "head" ? k.v.headFont : k.v.bodyFont;
  const brand = role === "head" ? k.brand?.headFont : k.brand?.bodyFont;
  const ref = String(picked || brand || DEFAULT_FACE);
  return parseFontRef(ref)?.family ?? ref;
};

/**
 * A banner-shaped board: the logo, the name and the tagline on the left, the
 * colors as bands across the right, running off its edges.
 */
const wideBoard = (k: LayoutKit) => {
  const { c, m, u, W, H, v } = k;
  const half = W * 0.42;
  const logo = Math.min(u * 14, H * 0.22);
  const mark = photo(
    k.image,
    { h: logo, w: logo, x: m, y: m },
    c.accent,
    "rect",
    0,
    "contain"
  );
  const top = m + (k.image ? logo + u * 4 : 0);
  const name = setText(k.head, said(v, "headline"), {
    fill: k.c.head ?? c.ink,
    keep: true,
    lead: 1,
    maxH: (H - top - m) * 0.55,
    size: u * 11,
    w: half - m,
    x: m,
    y: top,
  });
  const tagline = setText(k.body, said(v, "body"), {
    fill: k.c.text ?? c.muted,
    maxH: H - top - m - name.h - u * 3,
    size: u * 3.4,
    w: half - m,
    x: m,
    y: top + name.h + u * 3,
  });
  const box = { h: H, w: W - half - m, x: half + m, y: 0 };
  return mark + name.svg + tagline.svg + swatches(k, box);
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
    specimen(m, k.head, `Headlines · ${fontName(k, "head")}`) +
    specimen(m * 2 + col, k.body, `Text · ${fontName(k, "body")}`) +
    // The colors run off the sheet's sides and foot.
    swatches(k, { h: H - swatchY, w: W, x: 0, y: swatchY })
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

/** The brand board's colors: the brand's to start, added to or swapped. */
const SWATCHES_PARAM: StudioParam = {
  count: MAX_SWATCHES,
  key: "swatches",
  label: "Colors shown",
  max: MAX_SWATCHES,
  shown: true,
  type: "colors",
  when: (v) => !v.layout || v.layout === "brand-board",
};

export const brandLayoutsTool = layoutsTool({
  blurb:
    "Brand sheets from the kit's colors and type: a brand board, a business card front and back (3.5 × 2 in), a letterhead (Letter or A4), a logo lockup. The photo setting is the logo.",
  extraParams: [SWATCHES_PARAM, ...PRINT_PARAMS],
  id: "brand-layouts",
  layouts: BRAND_LAYOUTS,
  name: "Brand Layouts",
  pictureLabel: "Logo",
  sections: PRINT_SECTIONS,
});
