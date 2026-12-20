import type { StudioParam, StudioValues } from "../types";
import {
  type Box,
  folio,
  pageBody,
  pageTitle,
  runningHead,
} from "./guideParts";
import { rect, setText } from "./layoutKit";
import { rolesOf } from "./layoutRoles";
import type { LayoutKit } from "./layoutTool";
import { cardBack, cardFront, type PrintWords } from "./printLayouts";
import { letterhead } from "./printLetter";
import { PRINT_PARAMS, PRINT_SECTIONS } from "./printParams";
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
  const c = b?.contact;
  // Typed on the page, else the brand's own, else (with no brand at all)
  // the sample. A brand missing a line leaves it off: never a sample name.
  const from = (key: string, own: string | null | undefined, sample: string) =>
    line(k.v, key, b ? (own ?? "") : sample);
  // A line switched off in the settings is left off the card.
  const shown = (key: string, text: string) => (k.v[key] === false ? "" : text);
  return {
    address: shown("showAddress", from("address", c?.address, SAMPLE.address)),
    email: shown(
      "showEmail",
      from("email", c?.email, "hello@northlight.studio")
    ),
    name: from("cardName", c?.name, SAMPLE.name),
    phone: shown("showPhone", from("phone", c?.phone, SAMPLE.phone)),
    site: shown("showSite", b?.site ?? "northlight.studio"),
    tagline: shown(
      "showTagline",
      b ? (b.tagline ?? "") : "Photographs of the north"
    ),
    title: shown("showTitle", from("cardTitle", c?.title, SAMPLE.title)),
  };
};

const HEX = /^#[\da-f]{6}$/i;

/** The card's own color, when one is set; the page's ground on Auto. */
const cardColor = (k: LayoutKit): string => {
  const own = k.v.cardColor;
  return typeof own === "string" && HEX.test(own) ? own : k.c.ground;
};

/** A kit for a piece drawn at its own size, in the page's colors and type. */
const pieceKit = (k: LayoutKit, w: number, h: number): LayoutKit => {
  const u = Math.min(w, h * 1.8) / 100;
  // The card's own colors for its words, over the page's.
  const own = (key: string) => {
    const value = k.v[key];
    return typeof value === "string" && HEX.test(value) ? value : undefined;
  };
  const c = {
    ...k.c,
    head: own("cardNameColor") ?? k.c.head,
    kicker: own("cardTitleColor") ?? k.c.kicker,
    text: own("cardTextColor") ?? k.c.text,
  };
  return { ...k, c, H: h, m: u * 7, u, W: w, wide: w / h > 1.4 };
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
    placed(k, frontBox, (pk) => cardFront(pk, words), cardColor(k)) +
    caption(k, "Front · 3.5 × 2 in", frontBox) +
    placed(
      k,
      backBox,
      (pk) =>
        cardBack(pk, {
          ...words,
          name: k.brand?.contact?.company ?? k.brand?.name ?? words.name,
        }),
      c.accent
    ) +
    caption(k, "Back · 3.5 × 2 in", backBox)
  );
};

export const letterPage = (k: LayoutKit): string => {
  const { c, m, u, W, H } = k;
  const words = stationeryWords(k);
  const letterWords = {
    ...words,
    name: k.brand?.contact?.company ?? k.brand?.name ?? words.name,
  };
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
const isCardPage = (v: StudioValues) => v.layout === GUIDE_CARD;
const isLetterPage = (v: StudioValues) => v.layout === GUIDE_LETTER;

/** Which of Brand Layouts' print settings each stationery page takes. */
const CARD_KEYS = new Set([
  "showTitle",
  "printAlign",
  "logoPlace",
  "logoSize",
  "cardBar",
  "showName",
  "showTagline",
  "backGround",
  "backLogoSize",
  "cardBackColor",
]);
const LETTER_KEYS = new Set([
  "headerLayout",
  "contactPlace",
  "headRule",
  "letterLogo",
  "pageMargin",
]);

/**
 * The card and letterhead settings of Brand Layouts (printLayouts.ts), on
 * the guideline pages that show them: the card page has every card setting,
 * front and back; the letterhead page every letterhead one; both the
 * contact lines and which of them show.
 */
const PIECE_PARAMS: StudioParam[] = PRINT_PARAMS.map((p) => {
  let when = isStationery;
  if (CARD_KEYS.has(p.key)) {
    when = isCardPage;
  } else if (LETTER_KEYS.has(p.key)) {
    when = isLetterPage;
  }
  return { ...p, when };
});

export const STATIONERY_SECTIONS = PRINT_SECTIONS;

export const STATIONERY_PARAMS: StudioParam[] = [
  ...(
    [
      ["cardName", "Name on the card", SAMPLE.name],
      ["cardTitle", "Title on the card", SAMPLE.title],
    ] as const
  ).map(
    ([key, label, start]): StudioParam => ({
      default: "",
      key,
      label,
      maxLength: 80,
      placeholder: (_v, brand) =>
        brand
          ? (brand.contact?.[key === "cardName" ? "name" : "title"] ?? "")
          : start,
      section: "print",
      type: "text",
      when: isCardPage,
    })
  ),
  {
    auto: (v, palette, brand) => rolesOf(palette, v, brand).ground,
    default: "",
    key: "cardColor",
    label: "Card color (front)",
    section: "print",
    type: "color",
    when: isCardPage,
  },
  ...(
    [
      ["cardNameColor", "Name color", "head"],
      ["cardTitleColor", "Title color", "kicker"],
      ["cardTextColor", "Contact color", "text"],
    ] as const
  ).map(
    ([key, label, role]): StudioParam => ({
      auto: (v, palette, brand) => {
        const r = rolesOf(palette, v, brand);
        const auto = {
          head: r.ink,
          kicker: r.accent,
          text: r.muted,
        };
        return auto[role];
      },
      default: "",
      key,
      label,
      section: "print",
      type: "color",
      when: isCardPage,
    })
  ),
  ...PIECE_PARAMS,
];
