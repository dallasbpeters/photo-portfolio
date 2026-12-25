import { hex, rgb } from "../generators/recolor";
import type { StudioParam } from "../types";
import { shownColors } from "./colorBlock";
import { contrast } from "./colorMath";
import {
  type Box,
  faceName,
  inkOn,
  pageBody,
  pageTitle,
  runningHead,
} from "./guideParts";
import { photo, rect, said, setText } from "./layoutKit";
import type { Layout, LayoutKit } from "./layoutTool";
import { stacked } from "./tape";

/**
 * More brand guideline pages, on the patterns brand books share: a section
 * divider, a contents page, a typeface specimen, the colors by how much each
 * is used, the brand's values, and a photography mosaic. Every word is a
 * line of copy to change; every picture comes from the layout's photos.
 */

/** The lines of a field, one per line typed, empty ones dropped. */
const linesOf = (text: string): string[] =>
  text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

/** The dash between a value's name and what it means. */
const NAME_DASH = /\s+[—–-]\s+/;

/** A color mixed toward white by t (0 the color, 1 white). */
const tintOf = (color: string, t: number): string => {
  const [r = 0, g = 0, b = 0] = rgb(color);
  return hex(r + (255 - r) * t, g + (255 - g) * t, b + (255 - b) * t);
};

/* ---------------------------------------------------------------- divider */

/** The ground a dark divider is set on: the brand's darkest role. */
const darkGround = (k: LayoutKit): string =>
  contrast("#ffffff", k.c.ink) > contrast("#ffffff", k.c.ground)
    ? k.c.ink
    : k.c.ground;

/** The two lines of a divider, stacked from the foot of the page up. */
const dividerLines = (
  k: LayoutKit,
  ink: { name: string; number: string },
  sizes: { name: number; number: number },
  upper: boolean
): string => {
  const { m, W, H } = k;
  const style = (fill: string, size: number) => ({
    fill,
    keep: true,
    lead: 0.88,
    maxLines: 2,
    size,
    track: upper ? -0.02 : 0,
    upper,
    w: W - m * 2,
    x: m,
  });
  const name = setText(k.head, said(k.v, "headline"), {
    ...style(ink.name, sizes.name),
    y: 0,
  });
  const nameY = H - m - name.h;
  const number = setText(k.head, said(k.v, "kicker"), {
    ...style(ink.number, sizes.number),
    maxLines: 1,
    y: 0,
  });
  const numberY = nameY - number.h;
  return (
    setText(k.head, said(k.v, "kicker"), {
      ...style(ink.number, sizes.number),
      maxLines: 1,
      y: numberY,
    }).svg +
    setText(k.head, said(k.v, "headline"), {
      ...style(ink.name, sizes.name),
      y: nameY,
    }).svg
  );
};

/**
 * A section opening. Dark (the default): the brand's darkest to every edge,
 * the number and the name the same size, in capitals, in the accent, low on
 * the left. Brand color: the accent to every edge, the number huge over the
 * name.
 */
const divider = (k: LayoutKit): string => {
  const { c, u, W, H } = k;
  if (k.v.dividerStyle === "brand") {
    const ground = c.decor ?? c.accent;
    const ink = inkOn(ground);
    return (
      rect(0, 0, W, H, ground) +
      dividerLines(
        k,
        { name: ink, number: ink },
        { name: u * 9, number: u * 26 },
        false
      )
    );
  }
  const ground = darkGround(k);
  const lit = contrast(c.accent, ground) >= 3 ? c.accent : inkOn(ground);
  const size = u * (k.wide ? 17 : 14);
  return (
    rect(0, 0, W, H, ground) +
    dividerLines(
      k,
      { name: lit, number: lit },
      { name: size, number: size },
      true
    )
  );
};

export const DIVIDER_PARAMS: StudioParam[] = [
  {
    default: "",
    key: "dividerStyle",
    label: "Divider",
    options: [
      { label: "Dark, number and name alike", value: "" },
      { label: "Brand color, big number", value: "brand" },
    ],
    section: "page",
    type: "select",
    when: (v) => v.layout === "guide-divider",
  },
];

/* --------------------------------------------------------------- contents */

/** Contents: the title on the left, the sections numbered down the right. */
const contents = (k: LayoutKit): string => {
  const { c, m, u, W, H } = k;
  const left = k.wide ? W * 0.38 : W - m * 2;
  const head = runningHead(k, m, m, left);
  const titleY = m + (head.h ? head.h + u * 2 : 0);
  const title = pageTitle(
    k,
    { h: H * 0.3, w: left - m, x: m, y: titleY },
    u * 9
  );
  const listX = k.wide ? left + m : m;
  const listY = k.wide ? m : titleY + title.h + u * 6;
  const listW = W - listX - m;
  const entries = linesOf(said(k.v, "body")).slice(0, 12);
  const rowH = Math.min(u * 8, (H - listY - m) / Math.max(1, entries.length));
  const size = Math.min(u * 3.6, rowH * 0.45);
  const rows = entries
    .map((entry, i) => {
      const y = listY + i * rowH;
      const number = setText(k.body, String(i + 1).padStart(2, "0"), {
        fill: c.kicker ?? c.accent,
        maxLines: 1,
        size,
        track: 0.06,
        w: u * 10,
        x: listX,
        y: y + (rowH - size) / 2,
      });
      const name = setText(k.head, entry, {
        fill: c.head ?? c.ink,
        maxLines: 1,
        size,
        w: listW - u * 12,
        x: listX + u * 12,
        y: y + (rowH - size) / 2,
      });
      const rule = rect(
        listX,
        y + rowH - 1,
        listW,
        Math.max(1, u * 0.12),
        c.muted
      );
      return number.svg + name.svg + rule;
    })
    .join("");
  return (
    stacked({ w: left, x: m, y: m }, u * 2, () => head.svg + title.svg) + rows
  );
};

/* --------------------------------------------------------------- typeface */

const ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZ\nabcdefghijklmnopqrstuvwxyz\n0123456789 &?!@%";

/**
 * One typeface, large: its name as the specimen, a row of sizes, the
 * alphabet, and a paragraph set in the body face.
 */
const typeface = (k: LayoutKit): string => {
  const { c, m, u, W, H, v } = k;
  const font = k.head;
  const family = faceName(v.headFont || k.brand?.headFont);
  const head = runningHead(k, m, m, W - m * 2);
  const top = m + (head.h ? head.h + u * 3 : 0);
  // The headline as the specimen, the family named under it.
  const name = setText(font, said(v, "headline") || family, {
    fill: c.head ?? c.ink,
    keep: true,
    lead: 1,
    maxLines: 2,
    size: u * (k.wide ? 9 : 8),
    w: W - m * 2,
    x: m,
    y: top,
  });
  const label = setText(k.body, family, {
    fill: c.kicker ?? c.accent,
    maxLines: 1,
    size: u * 2.6,
    track: 0.12,
    upper: true,
    w: W - m * 2,
    x: m,
    y: top + name.h + u * 2,
  });
  const ladderY = top + name.h + label.h + u * 6;
  const sizes = [6, 4.4, 3.2, 2.4];
  const step = (W - m * 2) / sizes.length;
  const ladder = sizes
    .map((s, i) =>
      setText(font, "Aa123", {
        fill: c.ink,
        maxLines: 1,
        size: u * s,
        w: step,
        x: m + i * step,
        y: ladderY + u * (6 - s) * 0.8,
      })
    )
    .map((t) => t.svg)
    .join("");
  const bodyY = ladderY + u * 9;
  const colW = k.wide ? (W - m * 3) / 2 : W - m * 2;
  const alphabet = setText(font, ALPHABET, {
    fill: c.muted,
    lead: 1.35,
    maxH: H - bodyY - m,
    size: u * 2.4,
    w: colW,
    x: m,
    y: bodyY,
  });
  const sample = k.wide
    ? pageBody(k, { h: H - bodyY - m, w: colW, x: m * 2 + colW, y: bodyY })
    : { h: 0, svg: "" };
  return (
    stacked(
      { w: W - m * 2, x: m, y: m },
      u * 3,
      () => head.svg + name.svg + label.svg
    ) +
    ladder +
    alphabet.svg +
    sample.svg
  );
};

/* ------------------------------------------------------------ proportions */

/** How much of the page each color takes: the first most, each next less. */
const SHARES = [34, 22, 15, 11, 8, 6, 4];

/**
 * The colors by how much each is used: bars sized by share, named, with
 * three lighter tints of each beneath.
 */
const proportions = (k: LayoutKit): string => {
  const { c, m, u, W, H } = k;
  const colors = shownColors(k).slice(0, SHARES.length);
  const head = runningHead(k, m, m, W - m * 2);
  const titleY = m + (head.h ? head.h + u * 2 : 0);
  const title = pageTitle(
    k,
    { h: H * 0.16, w: W - m * 2, x: m, y: titleY },
    u * 7
  );
  const top = titleY + title.h + u * 4;
  if (!colors.length) {
    return head.svg + title.svg + rect(m, top, W - m * 2, H - top - m, c.muted);
  }
  const shares = colors.map((_, i) => SHARES[i] ?? 4);
  const total = shares.reduce((a, b) => a + b, 0);
  // The bars run to the foot of the page; the tints sit at the bottom.
  const tintH = (H - top) * 0.2;
  const barH = H - top - tintH;
  let x = m;
  const bars = colors
    .map((color, i) => {
      const w = ((W - m * 2) * (shares[i] ?? 0)) / total;
      const on = inkOn(color.value);
      const size = Math.min(u * 2.4, w * 0.12);
      const label = setText(
        k.body,
        `${color.name}\n${color.value.toUpperCase()}`,
        {
          fill: on,
          lead: 1.3,
          maxLines: 2,
          size,
          w: Math.max(0, w - u * 3),
          x: x + u * 1.5,
          y: top + barH - u * 1.5 - size * 2.6,
        }
      );
      const tints = [0.3, 0.55, 0.8]
        .map((t, j) =>
          rect(
            x,
            top + barH + (tintH / 3) * j,
            w + 0.5,
            tintH / 3 + 0.5,
            tintOf(color.value, t)
          )
        )
        .join("");
      const out = rect(x, top, w + 0.5, barH, color.value) + tints + label.svg;
      x += w;
      return out;
    })
    .join("");
  return (
    stacked({ w: W - m * 2, x: m, y: m }, u * 2, () => head.svg + title.svg) +
    bars
  );
};

/* ----------------------------------------------------------------- values */

/**
 * The brand's values: a statement across the top, then up to three values
 * in columns, each numbered, its name above what it means. Typed as lines
 * of "Name — what it means".
 */
const values = (k: LayoutKit): string => {
  const { c, m, u, W, H } = k;
  const head = runningHead(k, m, m, W - m * 2);
  const titleY = m + (head.h ? head.h + u * 2 : 0);
  const title = pageTitle(
    k,
    { h: H * 0.24, w: W * (k.wide ? 0.8 : 1) - m * 2, x: m, y: titleY },
    u * 5.5
  );
  const items = linesOf(said(k.v, "body")).slice(0, 3);
  const top = titleY + title.h + u * 5;
  const cols = Math.max(1, items.length);
  const gap = m * 0.6;
  const colW = (W - m * 2 - gap * (cols - 1)) / cols;
  const columns = items
    .map((line, i) => {
      const [name = "", ...rest] = line.split(NAME_DASH);
      const x = m + i * (colW + gap);
      const rule = rect(
        x,
        top,
        colW,
        Math.max(1, u * 0.2),
        c.decor ?? c.accent
      );
      const number = setText(k.body, String(i + 1).padStart(2, "0"), {
        fill: c.kicker ?? c.accent,
        maxLines: 1,
        size: u * 2.4,
        track: 0.1,
        w: colW,
        x,
        y: top + u * 3,
      });
      const named = setText(k.head, name, {
        fill: c.head ?? c.ink,
        maxLines: 2,
        size: u * 4.4,
        w: colW,
        x,
        y: top + u * 8,
      });
      const meaning = setText(k.body, rest.join(" — "), {
        fill: c.text ?? c.muted,
        lead: 1.45,
        maxH: H - (top + u * 10 + named.h) - m,
        size: u * 2.6,
        w: colW,
        x,
        y: top + u * 10 + named.h,
      });
      return rule + number.svg + named.svg + meaning.svg;
    })
    .join("");
  return (
    stacked({ w: W - m * 2, x: m, y: m }, u * 2, () => head.svg + title.svg) +
    columns
  );
};

/* ------------------------------------------------------------ photography */

/**
 * Photography: the title and a line beside a mosaic of the layout's photos,
 * one large and the rest stacked by it, touching.
 */
const mosaic = (k: LayoutKit): string => {
  const { c, m, u, W, H } = k;
  const words = k.wide ? W * 0.3 : W - m * 2;
  const head = runningHead(k, m, m, words);
  const titleY = m + (head.h ? head.h + u * 2 : 0);
  const title = pageTitle(
    k,
    { h: H * 0.25, w: words - (k.wide ? m : 0), x: m, y: titleY },
    u * 8
  );
  const body = pageBody(k, {
    h: H * 0.3,
    w: words - (k.wide ? m : 0),
    x: m,
    y: titleY + title.h + u * 3,
  });
  const area: Box = k.wide
    ? { h: H, w: W - words - m, x: words + m, y: 0 }
    : { h: H * 0.55, w: W, x: 0, y: H * 0.45 };
  const places = k.photos.length
    ? k.photos.slice(0, 5)
    : Array.from({ length: 3 }, () => ({ picture: null, slot: 0 }));
  const [first, ...rest] = places;
  const bigW = rest.length ? area.w * 0.6 : area.w;
  const big = first
    ? photo(
        first.picture,
        { h: area.h, w: bigW, x: area.x, y: area.y },
        c.muted,
        "rect",
        0,
        "cover",
        first.slot
      )
    : "";
  const h = area.h / Math.max(1, rest.length);
  const small = rest
    .map((p, i) =>
      photo(
        p.picture,
        { h, w: area.w - bigW, x: area.x + bigW, y: area.y + i * h },
        c.muted,
        "rect",
        0,
        "cover",
        p.slot
      )
    )
    .join("");
  return (
    stacked(
      { w: words, x: m, y: m },
      u * 2,
      () => head.svg + title.svg + body.svg
    ) +
    big +
    small
  );
};

export const MORE_GUIDE_LAYOUTS: Layout[] = [
  {
    brand: () => ({ body: null, headline: null, kicker: null }),
    draw: divider,
    id: "guide-divider",
    label: "Section divider",
    words: { headline: "Logo", kicker: "02" },
  },
  {
    brand: () => ({ body: null, headline: null, kicker: null }),
    draw: contents,
    id: "guide-contents",
    label: "Contents",
    words: {
      body: "Introduction\nLogo\nColor\nTypography\nVoice\nPhotography\nStationery",
      headline: "Contents",
      kicker: "Brand guidelines",
    },
  },
  {
    brand: () => ({ headline: null, kicker: null }),
    draw: typeface,
    id: "guide-typeface",
    label: "Typeface specimen",
    words: {
      body: "Set headlines tight and large; let the body breathe at a comfortable measure. One family carries the brand from a business card to a billboard.",
      headline: "Aa Bb Cc",
      kicker: "03 · Typeface",
    },
  },
  {
    brand: () => ({ headline: null, kicker: null }),
    draw: proportions,
    id: "guide-proportions",
    label: "Color proportions",
    words: { headline: "Color in use", kicker: "02 · Proportions" },
  },
  {
    brand: (b) => ({ body: null, headline: b.tagline ?? b.headline }),
    draw: values,
    id: "guide-values",
    label: "Values",
    words: {
      body: "Clarity — Say the plain thing, then stop.\nCare — Every frame is made by hand, start to finish.\nPatience — Wait for the light; it always comes back.",
      headline: "Pictures made slowly, for people who look closely.",
      kicker: "01 · Values",
    },
  },
  {
    brand: (b) => ({
      body: b.sentences[0] ?? null,
      headline: null,
      kicker: null,
    }),
    draw: mosaic,
    id: "guide-photography",
    label: "Photography mosaic",
    picture: "photo",
    words: {
      body: "Natural light, real places, room to breathe. Add more photos to fill the mosaic.",
      headline: "Photography",
      kicker: "06 · Imagery",
    },
  },
];
