import { parseFontRef } from "../../../../config/fontRef";
import { numOr } from "../generators/cellField";
import { COLORS_SECTION, colorBlock, colorParams } from "./colorBlock";
import { photo, rect, said, setText } from "./layoutKit";
import {
  DEFAULT_FACE,
  type Layout,
  type LayoutKit,
  layoutsTool,
  pill,
} from "./layoutTool";
import { PRINT_BLOCK_PARAMS, PRINT_BLOCK_SECTIONS } from "./printBlocks";
import {
  CARD_BACK,
  CARD_FRONT,
  cardBack,
  cardFront,
  LETTERHEAD,
} from "./printLayouts";
import { letterhead } from "./printLetter";
import { LETTER_PART_PARAMS, LETTER_PART_SECTIONS } from "./printLetterParts";
import {
  LETTER_PERSON_PARAMS,
  LETTER_PERSON_SECTIONS,
} from "./printLetterPerson";
import { PRINT_PARAMS, PRINT_SECTIONS } from "./printParams";
import {
  PRINT_PICTURE_PARAMS,
  PRINT_PICTURE_SECTIONS,
  placedPictures,
} from "./printPictures";

/**
 * Brand Layouts: the sheets a brand is handed over on (a brand board, a
 * business card, a letterhead, a logo lockup), set from the brand kit's
 * colors and type. The picture setting is the logo.
 */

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
  return mark + name.svg + tagline.svg + colorBlock(k, box, "rows");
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
    colorBlock(k, { h: H - swatchY, w: W, x: 0, y: swatchY }, "rows")
  );
};

const lockup: (k: LayoutKit) => string = (k) => {
  const { c, u, W, H, v } = k;
  // The logo is the lockup: centred, as large as the setting asks. Its box
  // is wide, since most marks are wordmarks; the logo fits inside it whole.
  const scale = Math.max(0.1, numOr(v.lockupLogo, 100) / 100);
  const logoW = Math.min(W * 0.9, W * 0.5 * scale);
  const fullLogo = Math.min(H * 0.8, H * 0.38 * scale);
  const name = setText(k.head, said(v, "headline"), {
    align: "center",
    fill: k.c.head ?? c.ink,
    keep: true,
    maxLines: k.wide ? 1 : 2,
    size: u * 7,
    w: W * 0.8,
    x: W * 0.1,
    y: 0,
  });
  const taglineStyle = {
    align: "center" as const,
    fill: k.c.text ?? c.muted,
    maxLines: 2,
    size: u * 2.6,
    track: 0.12,
    upper: true,
    w: W * 0.8,
    x: W * 0.1,
  };
  // Measured first (nothing measured reaches the drawing), so the logo,
  // name, tagline and button stack as one block, centred, never overlapping.
  const tagH = setText(k.body, said(v, "body"), { ...taglineStyle, y: 0 }).h;
  const button = said(v, "cta");
  const buttonW = button ? pill(k, button, 0, 0, c.accent, c.ground).w : 0;
  const buttonH = button ? u * 3.4 * 2.4 : 0;
  const below =
    name.h + (tagH ? u * 3 + tagH : 0) + (button ? u * 5 + buttonH : 0);
  // The logo gives way on a short canvas so everything under it still fits.
  const logo = Math.max(0, Math.min(fullLogo, H - k.m - below - u * 6));
  const markW = fullLogo > 0 ? logoW * (logo / fullLogo) : 0;
  const total = (logo ? logo + u * 6 : 0) + below;
  const top = Math.max(k.m * 0.5, (H - total) / 2);
  const mark = logo
    ? photo(
        k.image,
        { h: logo, w: markW, x: (W - markW) / 2, y: top },
        c.accent,
        "rect",
        0,
        "contain"
      )
    : "";
  const nameY = top + (logo ? logo + u * 6 : 0);
  const placed = setText(k.head, said(v, "headline"), {
    align: "center",
    fill: k.c.head ?? c.ink,
    keep: true,
    maxLines: k.wide ? 1 : 2,
    size: u * 7,
    w: W * 0.8,
    x: W * 0.1,
    y: nameY,
  });
  const tagY = nameY + placed.h + u * 3;
  const tagline = setText(k.body, said(v, "body"), {
    ...taglineStyle,
    y: tagY,
  });
  const cta = button
    ? pill(
        k,
        button,
        (W - buttonW) / 2,
        tagY + (tagline.h ? tagline.h + u * 5 : u * 2),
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
    draw: (k) => cardFront(k) + placedPictures(k),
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
    draw: (k) => cardBack(k) + placedPictures(k),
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
    draw: (k) => letterhead(k) + placedPictures(k),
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
  extraParams: [
    {
      default: 100,
      key: "lockupLogo",
      label: "Logo size (%)",
      max: 250,
      min: 20,
      step: 5,
      type: "range",
      when: (v) => v.layout === "lockup",
    },
    ...colorParams((v) => !v.layout || v.layout === "brand-board", "rows"),
    ...PRINT_PARAMS,
    ...PRINT_BLOCK_PARAMS,
    ...PRINT_PICTURE_PARAMS,
    ...LETTER_PART_PARAMS,
    ...LETTER_PERSON_PARAMS,
  ],
  id: "brand-layouts",
  layouts: BRAND_LAYOUTS,
  name: "Brand Layouts",
  pictureLabel: "Logo",
  sections: [
    COLORS_SECTION,
    ...PRINT_SECTIONS,
    ...PRINT_BLOCK_SECTIONS,
    ...PRINT_PICTURE_SECTIONS,
    ...LETTER_PART_SECTIONS,
    ...LETTER_PERSON_SECTIONS,
  ],
});
