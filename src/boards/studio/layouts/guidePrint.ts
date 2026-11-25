import type { StudioParam, StudioValues } from "../types";
import type { BrandCopy } from "./brandCopy";
import {
  type Box,
  folio,
  logoScaleOf,
  pageBody,
  pageTitle,
  runningHead,
} from "./guideParts";
import { rect, setText } from "./layoutKit";
import type { LayoutKit } from "./layoutTool";
import {
  cardBack,
  cardFront,
  letterhead,
  type PrintWords,
} from "./printLayouts";
import { raw, shifted } from "./tape";

/**
 * The stationery pages of the brand guidelines: the business card, front and
 * back, and the letterhead, each drawn as it prints (3.5 × 2 in, 8.5 × 11 in)
 * and set into the page at its true proportions with a caption.
 *
 * The pieces go to a frame as one picture each: the page's own words stay
 * editable, and the pieces are edited in Brand Layouts, where they print from.
 */

export const GUIDE_CARD = "guide-card";
export const GUIDE_LETTER = "guide-letterhead";

/** The print pieces' own pixels, at 300 dpi. */
const CARD = { h: 600, w: 1050 };
const LETTER = { h: 3300, w: 2550 };

const isStationery = (v: StudioValues) =>
  v.layout === GUIDE_CARD || v.layout === GUIDE_LETTER;

const LETTER_TEXT =
  "Dear Jordan,\n\nThank you for the commission. The prints are on their way and should arrive by Friday.\n\nWith thanks,\nAvery";

/** The piece's kit with the letter as its words, not the page's own line. */
const withLetter = (pk: LayoutKit): LayoutKit => ({
  ...pk,
  v: { ...pk.v, kicker: LETTER_TEXT },
});

const SAMPLE = {
  address: "214 Harbor Street, Duluth MN 55802",
  name: "Your Name",
  phone: "(612) 555-0142",
  title: "Title",
};

const line = (v: StudioValues, key: string, start: string) => {
  const value = v[key];
  return typeof value === "string" && value !== "" ? value.trim() : start;
};

/** The words on the pieces: typed on the page, else the brand's, else samples. */
export const stationeryWords = (k: LayoutKit): PrintWords => {
  const b = k.brand;
  const site = b?.site ?? "northlight.studio";
  return {
    address: line(k.v, "address", SAMPLE.address),
    email: line(k.v, "email", `hello@${site}`),
    name: line(k.v, "cardName", SAMPLE.name),
    phone: line(k.v, "phone", SAMPLE.phone),
    site,
    tagline: b?.tagline ?? "Photographs of the north",
    title: line(k.v, "cardTitle", SAMPLE.title),
  };
};

/** A kit for a piece drawn at its own size, in the page's colours and type. */
const pieceKit = (k: LayoutKit, w: number, h: number): LayoutKit => {
  const u = Math.min(w, h * 1.8) / 100;
  // The page's Logo size carries into the pieces' own logo settings.
  const s = logoScaleOf(k.v);
  const v = {
    ...k.v,
    backLogoSize: Math.min(70, 40 * s),
    letterLogo: Math.min(25, 9 * s),
    logoSize: Math.min(60, 26 * s),
  };
  return { ...k, H: h, m: u * 7, u, v, W: w, wide: w / h > 1.4 };
};

/**
 * A piece drawn into a box on the page at the box's own size: every size in
 * it is measured from its canvas, so it comes out as it prints, only smaller,
 * and each of its parts is a layer of the page (shifted, tape.ts).
 */
const placed = (
  k: LayoutKit,
  box: Box,
  draw: (pk: LayoutKit) => string,
  ground: string
) => {
  const pk = pieceKit(k, box.w, box.h);
  const edge = Math.max(1, k.u * 0.12);
  return (
    rect(box.x, box.y, box.w, box.h, ground) +
    shifted(box.x, box.y, () => draw(pk)) +
    raw(
      `<rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" fill="none" stroke="${k.c.muted}" stroke-width="${edge}"/>`
    )
  );
};

/** The largest box of an aspect that fits in a space, centred in it. */
const fitted = (space: Box, aspect: number): Box => {
  const w = Math.min(space.w, space.h * aspect);
  const h = w / aspect;
  return {
    h,
    w,
    x: space.x + (space.w - w) / 2,
    y: space.y + (space.h - h) / 2,
  };
};

const caption = (k: LayoutKit, text: string, box: Box) =>
  setText(k.body, text, {
    fill: k.c.muted,
    maxLines: 1,
    size: k.u * 2.1,
    track: 0.1,
    upper: true,
    w: box.w,
    x: box.x,
    y: box.y + box.h + k.u * 2,
  }).svg;

/** Running head and title across the top; returns where the page goes on. */
const pageHead = (k: LayoutKit, w: number) => {
  const { m, u } = k;
  const head = runningHead(k, m, m, w);
  const titleY = m + (head.h ? head.h + u * 2 : 0);
  const title = pageTitle(k, { h: k.H * 0.14, w, x: m, y: titleY }, u * 6);
  return { bottom: titleY + title.h, svg: head.svg + title.svg };
};

export const cardPage = (k: LayoutKit): string => {
  const { c, m, u, W, H } = k;
  const words = stationeryWords(k);
  const top = pageHead(k, W - m * 2);
  const spaceY = top.bottom + u * 5;
  const space = { h: H - m - u * 5 - spaceY, w: W - m * 2, x: m, y: spaceY };
  const aspect = CARD.w / CARD.h;
  const gap = u * 4;
  const halves = k.wide
    ? [
        { ...space, w: (space.w - gap) / 2 },
        { ...space, w: (space.w - gap) / 2, x: space.x + (space.w + gap) / 2 },
      ]
    : [
        { ...space, h: (space.h - gap - u * 5) / 2 },
        {
          ...space,
          h: (space.h - gap - u * 5) / 2,
          y: space.y + (space.h + gap + u * 5) / 2,
        },
      ];
  const [frontBox, backBox] = halves.map((h) => fitted(h, aspect));
  if (!(frontBox && backBox)) {
    return top.svg;
  }
  return (
    top.svg +
    placed(k, frontBox, (pk) => cardFront(pk, words), c.ground) +
    caption(k, "Front · 3.5 × 2 in", frontBox) +
    placed(
      k,
      backBox,
      (pk) => cardBack(pk, { ...words, name: k.brand?.name ?? words.name }),
      c.accent
    ) +
    caption(k, "Back · 3.5 × 2 in", backBox)
  );
};

export const letterPage = (k: LayoutKit): string => {
  const { c, m, u, W, H } = k;
  const words = stationeryWords(k);
  const letterWords = { ...words, name: k.brand?.name ?? words.name };
  const aspect = LETTER.w / LETTER.h;
  const footY = H - m - u * 5;
  if (k.wide) {
    const sheet = fitted(
      { h: H - m * 2 - u * 6, w: W * 0.4, x: W * 0.56, y: m },
      aspect
    );
    const textW = sheet.x - m * 2;
    const top = pageHead(k, textW);
    const body = pageBody(k, {
      h: footY - u * 4 - (top.bottom + u * 4),
      w: textW,
      x: m,
      y: top.bottom + u * 4,
    });
    return (
      top.svg +
      body.svg +
      placed(
        k,
        sheet,
        (pk) => letterhead(withLetter(pk), letterWords),
        c.ground
      ) +
      caption(k, "Letter · 8.5 × 11 in", sheet) +
      folio(k, { h: 0, w: textW, x: m, y: footY })
    );
  }
  const top = pageHead(k, W - m * 2);
  const sheet = fitted(
    {
      h: footY - u * 8 - (top.bottom + u * 4),
      w: W - m * 2,
      x: m,
      y: top.bottom + u * 4,
    },
    aspect
  );
  return (
    top.svg +
    placed(
      k,
      sheet,
      (pk) => letterhead(withLetter(pk), letterWords),
      c.ground
    ) +
    caption(k, "Letter · 8.5 × 11 in", sheet) +
    folio(k, { h: 0, w: W - m * 2, x: m, y: footY })
  );
};

/** The lines the stationery pages print, typed on the page itself. */
export const STATIONERY_PARAMS: StudioParam[] = (
  [
    ["cardName", "Name on the card", SAMPLE.name],
    ["cardTitle", "Title on the card", SAMPLE.title],
    ["email", "Email", "hello@your site"],
    ["phone", "Phone", SAMPLE.phone],
    ["address", "Address", SAMPLE.address],
  ] as const
).map(
  ([key, label, start]): StudioParam => ({
    default: "",
    key,
    label,
    maxLength: 80,
    placeholder: (_v, brand: BrandCopy | null) =>
      key === "email" && brand ? `hello@${brand.site}` : start,
    type: "text",
    when: isStationery,
  })
);
