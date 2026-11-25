import type { StudioValues } from "../types";
import { contrast, photo, rect, said, setText } from "./layoutKit";
import { type Layout, type LayoutKit, layoutsTool, pill } from "./layoutTool";
import { raw } from "./tape";

/**
 * Brand Layouts: the sheets a brand is handed over on (a brand board, a
 * business card, a letterhead, a logo lockup), set from the brand kit's
 * colours and type. The picture setting is the logo.
 */

const MAX_SWATCHES = 6;
/** Contrast with the ground under which a swatch needs an edge to show. */
const EDGE_BELOW = 1.3;

/** Whichever of the ground and the ink reads better on a colour. */
const labelOn = (k: LayoutKit, colour: string) =>
  contrast(k.c.ink, colour) >= contrast(k.c.ground, colour)
    ? k.c.ink
    : k.c.ground;

const swatches = (
  k: LayoutKit,
  box: { h: number; w: number; x: number; y: number }
) => {
  const colours = [...new Set(k.palette)].slice(0, MAX_SWATCHES);
  if (!colours.length) {
    return "";
  }
  const gap = k.u * 1.4;
  const w = (box.w - gap * (colours.length - 1)) / colours.length;
  return colours
    .map((colour, i) => {
      const x = box.x + i * (w + gap);
      const label = setText(k.body, colour.toUpperCase(), {
        fill: labelOn(k, colour),
        maxLines: 1,
        size: k.u * 2.4,
        track: 0.04,
        w: w - k.u * 3,
        x: x + k.u * 1.5,
        y: box.y + box.h - k.u * 4.4,
      });
      // A swatch the colour of the ground would vanish into it: edge it.
      const edge =
        contrast(colour, k.c.ground) < EDGE_BELOW
          ? raw(
              `<rect x="${x}" y="${box.y}" width="${w}" height="${box.h}" fill="none" stroke="${k.c.muted}" stroke-width="${Math.max(1, k.u * 0.2)}"/>`
            )
          : "";
      return rect(x, box.y, w, box.h, colour) + edge + label.svg;
    })
    .join("");
};

const fontName = (v: StudioValues, key: string) => String(v[key] || "DM Sans");

/** A banner-shaped board: the name on the left, the colours across the right. */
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

const card: (k: LayoutKit) => string = (k) => {
  const { c, m, u, W, H, v } = k;
  const bar = rect(0, 0, u * 3, H, c.accent);
  const logo = u * 24;
  const mark = photo(
    k.image,
    { h: logo, w: logo, x: W - m - logo, y: m },
    c.muted,
    "rect",
    u * 2,
    "contain"
  );
  const textW = W - m * 3 - logo;
  const name = setText(k.head, said(v, "headline"), {
    fill: k.c.head ?? c.ink,
    keep: true,
    lead: 1.02,
    maxH: H * 0.34,
    size: u * 10,
    w: textW,
    x: m + u * 2,
    y: m,
  });
  const title = setText(k.body, said(v, "kicker"), {
    fill: k.c.kicker ?? c.accent,
    maxLines: 1,
    size: u * 4,
    track: 0.1,
    upper: true,
    w: textW,
    x: m + u * 2,
    y: m + name.h + u * 4,
  });
  // Down at the foot, but never up into the title on a short card.
  const contactY = Math.max(H - m - H * 0.4, m + name.h + title.h + u * 12);
  const contact = setText(k.body, said(v, "body"), {
    fill: k.c.text ?? c.muted,
    lead: 1.4,
    maxH: H - m - u * 6 - contactY,
    size: u * 4.6,
    w: W - m * 2 - u * 2,
    x: m + u * 2,
    y: contactY,
  });
  const site = setText(k.body, said(v, "handle"), {
    align: "right",
    fill: c.ink,
    maxLines: 1,
    size: u * 4.6,
    w: W - m * 2,
    x: m,
    y: H - m - u * 4.6,
  });
  return bar + mark + name.svg + title.svg + contact.svg + site.svg;
};

const letterhead: (k: LayoutKit) => string = (k) => {
  const { c, m, u, W, H, v } = k;
  const logo = u * 12;
  const mark = photo(
    k.image,
    { h: logo, w: logo, x: m, y: m },
    c.accent,
    "rect",
    u,
    "contain"
  );
  const name = setText(k.head, said(v, "headline"), {
    fill: k.c.head ?? c.ink,
    keep: true,
    maxH: u * 11,
    size: u * 5,
    w: W - m * 2 - logo - u * 4,
    x: m + logo + u * 4,
    y: m + logo / 2 - u * 3,
  });
  const rule = rect(
    m,
    m + logo + u * 4,
    W - m * 2,
    Math.max(1, u * 0.3),
    c.accent
  );
  const body = setText(k.body, said(v, "kicker"), {
    fill: k.c.kicker ?? c.muted,
    lead: 1.5,
    maxH: H - m - u * 12 - (m + logo + u * 12),
    size: u * 2.8,
    w: W - m * 2,
    x: m,
    y: m + logo + u * 12,
  });
  const footRule = rect(
    m,
    H - m - u * 9,
    W - m * 2,
    Math.max(1, u * 0.15),
    c.muted
  );
  const contact = setText(k.body, said(v, "body").replace(/\n/g, "  ·  "), {
    fill: k.c.text ?? c.muted,
    maxLines: 2,
    size: u * 2.4,
    w: W - m * 2,
    x: m,
    y: H - m - u * 6,
  });
  return mark + name.svg + rule + body.svg + footRule + contact.svg;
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
    brand: (b) => ({
      body: null,
      handle: b.site,
      headline: null,
      kicker: null,
    }),
    draw: card,
    id: "business-card",
    label: "Business card",
    picture: "logo",
    words: {
      body: "hello@northlight.studio\n(612) 555-0142",
      headline: "Avery Lund",
      kicker: "Photographer",
    },
  },
  {
    brand: (b) => ({
      body: `${b.name}\n${b.site}`,
      headline: b.name,
      kicker: null,
    }),
    draw: letterhead,
    id: "letterhead",
    label: "Letterhead",
    picture: "logo",
    words: {
      body: "Northlight Studio\n214 Harbor Street, Duluth MN\nnorthlight.studio",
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
    "Brand sheets from the kit's colours and type: a brand board, a business card, a letterhead, a logo lockup. The photo setting is the logo.",
  id: "brand-layouts",
  layouts: BRAND_LAYOUTS,
  name: "Brand Layouts",
  pictureLabel: "Logo",
});
