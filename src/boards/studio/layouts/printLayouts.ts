import type { StudioValues } from "../types";
import type { BrandCopy } from "./brandCopy";
import { contrast } from "./colorMath";
import { photo, rect, type SetText, said, setText } from "./layoutKit";
import type { LayoutKit } from "./layoutTool";
import { studioBackground } from "./studioBackground";

/**
 * Print pieces: a business card (front and back, 3.5 × 2 in) and a
 * letterhead (Letter or A4), with the controls a print job needs — which
 * lines show, where the logo sits and how big, left or centred, where the
 * contact block goes, the page's margins.
 *
 * Every size is in the kit's units, so a piece drawn at 300 dpi for print
 * and the same piece shrunk onto a guideline page come out alike.
 */

const HEX6 = /^#[\da-f]{6}$/i;

export const CARD_FRONT = "business-card";
export const CARD_BACK = "business-card-back";
export const LETTERHEAD = "letterhead";

export const isCard = (v: StudioValues) =>
  v.layout === CARD_FRONT || v.layout === CARD_BACK;
export const isFront = (v: StudioValues) => v.layout === CARD_FRONT;
export const isBack = (v: StudioValues) => v.layout === CARD_BACK;
export const isLetter = (v: StudioValues) => v.layout === LETTERHEAD;
export const isPrint = (v: StudioValues) => isCard(v) || isLetter(v);

/** The lines of a card or letterhead, each with whether it shows. */
export interface PrintWords {
  address: string;
  email: string;
  name: string;
  phone: string;
  site: string;
  tagline: string;
  title: string;
}

export const SAMPLE = {
  address: "214 Harbor Street, Duluth MN 55802",
  phone: "(612) 555-0142",
};

/** The email a card starts with: at the brand's own site. */
/**
 * A contact line before anything is typed: the brand's own (BrandContact);
 * with a brand that doesn't hold one, nothing (the line is left off); with
 * no brand chosen, the sample, so the layout still shows its shape.
 */
export const contactLine = (
  brand: BrandCopy | null,
  key: "address" | "email" | "phone",
  sample: string
): string => (brand ? (brand.contact?.[key] ?? "") : sample);

export const emailFor = (brand: BrandCopy | null) =>
  contactLine(brand, "email", "hello@northlight.studio");

/** A typed line, or the start it stands for; one space hides it. */
const typed = (v: StudioValues, key: string, start: string) => {
  const value = v[key];
  if (typeof value === "string" && value !== "") {
    return value.trim();
  }
  return start;
};

const shows = (v: StudioValues, key: string) => v[key] !== false;

/** The lines as set: the shared fields, then the print ones, less hidden. */
export const printWords = (k: LayoutKit): PrintWords => {
  const { v } = k;
  const line = (show: string, value: string) => (shows(v, show) ? value : "");
  return {
    address: line(
      "showAddress",
      typed(v, "address", contactLine(k.brand, "address", SAMPLE.address))
    ),
    email: line("showEmail", typed(v, "email", emailFor(k.brand))),
    name: said(v, "headline"),
    phone: line(
      "showPhone",
      typed(v, "phone", contactLine(k.brand, "phone", SAMPLE.phone))
    ),
    site: line("showSite", said(v, "handle")),
    tagline: line("showTagline", said(v, "body")),
    title: line("showTitle", said(v, "kicker")),
  };
};

type Align = "center" | "left";
const alignOf = (v: StudioValues): Align | "right" => {
  if (v.printAlign === "center" || v.printAlign === "right") {
    return v.printAlign;
  }
  return "left";
};
const percent = (v: StudioValues, key: string, start: number) => {
  const n = Number(v[key]);
  return Number.isFinite(n) && v[key] !== "" && v[key] !== null ? n : start;
};

/** Measured, not drawn: how tall a block will be at this width. */
const heightOf = (
  font: LayoutKit["body"],
  content: string,
  size: number,
  w: number,
  lead = 1.35
): number =>
  setText(font, content, { fill: "#000", lead, size, w, x: 0, y: 0 }).h;

const contactText = (w: PrintWords, joiner: string) =>
  [w.email, w.phone, w.site, w.address].filter(Boolean).join(joiner);

/* ----------------------------------------------------------------- card */

const cardBar = (k: LayoutKit) => {
  const { u, W, H } = k;
  const fill = k.c.decor ?? k.c.accent;
  const t = u * 1.6;
  if (k.v.cardBar === "top") {
    return rect(0, 0, W, t, fill);
  }
  if (k.v.cardBar === "bottom") {
    return rect(0, H - t, W, t, fill);
  }
  return "";
};

/** How far down its room a block sits: the top, the middle, the foot. */
const placeShare = (place: unknown): number => {
  if (place === "middle") {
    return 0.5;
  }
  return place === "bottom" ? 1 : 0;
};

/** A picked hex color under `key`, else the fallback. */
const pickedInk = (v: LayoutKit["v"], key: string, fallback: string) => {
  const value = v[key];
  return typeof value === "string" && HEX6.test(value) ? value : fallback;
};

/**
 * The front's colors. A card color of its own wins over the page ground
 * (null when none is picked, so the page shows through as before); the lines
 * each take their own color when one is picked, else the brand's role.
 */
const cardFrontInks = (k: LayoutKit) => {
  const { c, v } = k;
  return {
    ground: pickedInk(v, "cardColor", "") || null,
    name: pickedInk(v, "cardNameColor", c.head ?? c.ink),
    text: pickedInk(v, "cardTextColor", c.text ?? c.muted),
    title: pickedInk(v, "cardTitleColor", c.kicker ?? c.accent),
  };
};

/** The front: name, title, contact lines, and the logo where it was put. */
export const cardFront = (k: LayoutKit, words = printWords(k)): string => {
  const { c, m, u, W, H, v } = k;
  const align = alignOf(v);
  const ink = cardFrontInks(k);
  const place = String(v.logoPlace || "top-right");
  const wanted = place === "none" ? 0 : (H * percent(v, "logoSize", 26)) / 100;
  const contactSize = u * 3.4;
  // Centred, the lines run together in a short block under the name.
  const contact = contactText(words, align === "center" ? "  ·  " : "\n");
  const contactH = contact
    ? heightOf(k.body, contact, contactSize, W - m * 2, 1.4)
    : 0;
  const contactY = H - m - contactH;
  const titleSize = u * 3.2;
  const titleH = words.title ? titleSize * 1.4 : 0;
  // The logo stands beside the name when it is on the side the words aren't;
  // otherwise it stacks over the name and gives way so the name keeps room.
  const besideLogo =
    (align === "left" && place === "top-right") ||
    (align === "right" && place === "top-left");
  const stacked = !besideLogo;
  const L = stacked
    ? Math.max(0, Math.min(wanted, contactY - m - u * 18 - titleH))
    : wanted;
  const nameW = besideLogo ? W - m * 3 - L : W - m * 2;
  const nameX = besideLogo && align === "right" ? m * 2 + L : m;
  const logoBox = {
    h: L,
    w: L,
    x: (() => {
      if (align === "center") {
        return (W - L) / 2;
      }
      return place === "top-right" ? W - m - L : m;
    })(),
    y: m,
  };
  const textAlign = align;
  // Where the name and title sit in the room between the logo and the
  // contact lines: measured first, then placed.
  const firstY = m + (stacked && L ? L + u * 4 : 0);
  const measure = setText(k.head, words.name, {
    fill: "#000",
    keep: true,
    lead: 1.02,
    maxH: Math.max(u * 4, contactY - firstY - titleH - u * 6),
    size: u * 8,
    w: nameW,
    x: 0,
    y: 0,
  });
  const block = measure.h + (words.title ? u * 2 + titleH : 0);
  const room = Math.max(0, contactY - u * 4 - firstY - block);
  const nameY = firstY + room * placeShare(v.cardNamePlace);
  const name: SetText = setText(k.head, words.name, {
    align: textAlign,
    fill: ink.name,
    keep: true,
    lead: 1.02,
    maxH: Math.max(u * 4, contactY - firstY - titleH - u * 6),
    size: u * 8,
    w: nameW,
    x: nameX,
    y: nameY,
  });
  const title = setText(k.body, words.title, {
    align: textAlign,
    fill: ink.title,
    maxLines: 1,
    size: titleSize,
    track: 0.12,
    upper: true,
    w: nameW,
    x: nameX,
    y: nameY + name.h + u * 2,
  });
  const lines = setText(k.body, contact, {
    align: textAlign,
    fill: ink.text,
    lead: 1.4,
    maxH: H - m - (nameY + name.h + title.h + u * 4),
    size: contactSize,
    w: W - m * 2,
    x: m,
    y: contactY,
  });
  const logo = L ? photo(k.image, logoBox, c.muted, "rect", 0, "contain") : "";
  const ground = ink.ground ? rect(0, 0, W, H, ink.ground) : "";
  return ground + cardBar(k) + logo + name.svg + title.svg + lines.svg;
};

/** The color the back is printed in: ink, ground, or the accent. */
export const backGroundOf = (c: LayoutKit["c"], back: string): string => {
  if (back === "ink") {
    return c.ink;
  }
  if (back === "ground") {
    return c.ground;
  }
  return c.accent;
};

/** The back: the brand's color, the logo in the middle, a line under it. */
export const cardBack = (k: LayoutKit, words = printWords(k)): string => {
  const { c, u, W, H, v } = k;
  const back = String(v.backGround || "accent");
  // A back color of its own wins over the choice of role, and its words
  // take whichever of the ground and the ink reads on it.
  const own =
    typeof v.cardBackColor === "string" && HEX6.test(v.cardBackColor)
      ? v.cardBackColor
      : null;
  const ground = own ?? backGroundOf(c, back);
  let ink = back === "ink" || back === "accent" ? c.ground : c.ink;
  if (own) {
    ink = contrast(c.ink, own) >= contrast(c.ground, own) ? c.ink : c.ground;
  }
  const L = (H * percent(v, "backLogoSize", 40)) / 100;
  const nameSize = u * 6;
  const showName = shows(v, "showName");
  const nameH = showName
    ? heightOf(k.head, words.name, nameSize, W * 0.8, 1.02)
    : 0;
  const tagSize = u * 3.2;
  const below = [words.tagline, words.site].filter(Boolean).join("\n");
  const belowH = below ? heightOf(k.body, below, tagSize, W * 0.8) : 0;
  const stackH =
    L + (nameH ? nameH + u * 4 : 0) + (belowH ? belowH + u * 3 : 0);
  // The logo and words in the middle, or at the top or foot of the card.
  let top = Math.max(k.m * 0.5, (H - stackH) / 2);
  if (v.backPlace === "top") {
    top = k.m;
  } else if (v.backPlace === "bottom") {
    top = Math.max(k.m * 0.5, H - k.m - stackH);
  }
  const logo = photo(
    k.image,
    { h: L, w: L, x: (W - L) / 2, y: top },
    ink,
    "rect",
    0,
    "contain"
  );
  const nameY = top + L + u * 4;
  const name = showName
    ? setText(k.head, words.name, {
        align: "center",
        // The name's own color, unless it would vanish on the back.
        fill: c.head && contrast(c.head, ground) >= 3 ? c.head : ink,
        keep: true,
        lead: 1.02,
        maxH: Math.max(u * 4, H - nameY - belowH - u * 3 - k.m * 0.5),
        size: nameSize,
        w: W * 0.8,
        x: W * 0.1,
        y: nameY,
      })
    : { h: 0, svg: "" };
  const tagY = name.h ? nameY + name.h + u * 3 : top + L + u * 5;
  const tag = setText(k.body, below, {
    align: "center",
    fill: ink,
    lead: 1.45,
    maxH: H - tagY - k.m * 0.5,
    size: tagSize,
    track: 0.08,
    w: W * 0.8,
    x: W * 0.1,
    y: tagY,
  });
  const backdrop = studioBackground(
    k,
    { h: H, w: W, x: 0, y: 0 },
    "cardBg",
    "cardBgOpacity"
  );
  return rect(0, 0, W, H, ground) + backdrop + logo + name.svg + tag.svg;
};

/* ----------------------------------------------------------- letterhead */

/** Where the letterhead's logo and name start, across the page. */
const letterHeadX = (
  head: string,
  centred: boolean,
  { L, W, m, u }: { L: number; W: number; m: number; u: number }
): { logoX: number; nameX: number } => {
  if (centred) {
    return { logoX: (W - L) / 2, nameX: m };
  }
  if (head === "logo-right") {
    return { logoX: W - m - L, nameX: m };
  }
  return { logoX: m, nameX: m + L + u * 4 };
};

/** The contact block in the head, standing opposite the logo. */
const letterHeadContact = (
  k: LayoutKit,
  block: string,
  head: string,
  { m, nameW }: { m: number; nameW: number }
): string => {
  const { c, u, W } = k;
  const right = head === "logo-right";
  return setText(k.body, block, {
    align: right ? "left" : "right",
    fill: c.text ?? c.muted,
    lead: 1.45,
    size: u * 2.4,
    w: W * 0.3,
    x: right ? m + nameW + u * 4 : W - m - W * 0.3,
    y: m,
  }).svg;
};

/** The contact block along the foot, under a thin rule. */
const letterFoot = (
  k: LayoutKit,
  block: string,
  centred: boolean,
  m: number
): string => {
  const { c, u, W, H } = k;
  return (
    rect(m, H - m - u * 6, W - m * 2, Math.max(1, u * 0.12), c.muted) +
    setText(k.body, block, {
      align: centred ? "center" : "left",
      fill: c.text ?? c.muted,
      maxLines: 2,
      size: u * 2.4,
      w: W - m * 2,
      x: m,
      y: H - m - u * 3.4,
    }).svg
  );
};

/** The contact block as a column down the left, beside the letter. */
const letterSide = (
  k: LayoutKit,
  block: string,
  { m, w, y }: { m: number; w: number; y: number }
): string =>
  setText(k.body, block, {
    fill: k.c.text ?? k.c.muted,
    lead: 1.5,
    maxH: k.H - m - y,
    size: k.u * 2.4,
    w,
    x: m,
    y,
  }).svg;

/** The letterhead: its head, the letter, and the contact block. */
export const letterhead = (k: LayoutKit, words = printWords(k)): string => {
  const { c, u, W, H, v } = k;
  const m = (W * percent(v, "pageMargin", 9)) / 100;
  const head = String(v.headerLayout || "logo-left");
  const where = String(v.contactPlace || "footer");
  const L = (W * percent(v, "letterLogo", 9)) / 100;
  const rule = Math.max(1, u * 0.2);
  const accent = c.decor ?? c.accent;
  const centred = head === "centred";
  const { logoX, nameX } = letterHeadX(head, centred, { L, m, u, W });
  const logo = photo(
    k.image,
    { h: L, w: L, x: logoX, y: m },
    c.muted,
    "rect",
    0,
    "contain"
  );
  const block = contactText(words, where === "footer" ? "   ·   " : "\n");
  // The contact block is set at one size wherever it stands.
  const contactSize = u * 2.4;
  // The name beside the logo, or under it when the head is centred.
  const nameW = centred ? W - m * 2 : W - m * 3 - L - W * 0.3;
  const name = setText(k.head, words.name, {
    align: centred ? "center" : "left",
    fill: c.head ?? c.ink,
    keep: true,
    maxH: centred ? u * 8 : L,
    size: u * 4.6,
    w: nameW,
    x: nameX,
    y: centred ? m + L + u * 3 : m + L / 2 - u * 2.6,
  });
  const inHead = where === "header" && !centred;
  const headContactH = inHead
    ? heightOf(k.body, block, contactSize, W * 0.3, 1.45)
    : 0;
  const headBottom = Math.max(
    centred ? m + L + u * 3 + name.h : m + L,
    m + headContactH
  );
  // In the head, the contact block stands opposite the logo.
  const headContact = inHead
    ? letterHeadContact(k, block, head, { m, nameW })
    : "";
  const ruleY = headBottom + u * 4;
  const headRule = shows(v, "headRule")
    ? rect(m, ruleY, W - m * 2, rule, accent)
    : "";
  const footerH = where === "footer" ? u * 10 : 0;
  const sideW = where === "side" ? W * 0.22 : 0;
  const bodyX = m + (sideW ? sideW + u * 5 : 0);
  const bodyY = ruleY + u * 10;
  const letter = setText(k.body, said(v, "kicker"), {
    fill: c.text ?? c.muted,
    lead: 1.55,
    maxH: H - m - footerH - bodyY,
    size: u * 2.6,
    w: W - m - bodyX,
    x: bodyX,
    y: bodyY,
  });
  const side =
    where === "side" ? letterSide(k, block, { m, w: sideW, y: bodyY }) : "";
  const foot = where === "footer" ? letterFoot(k, block, centred, m) : "";
  return logo + name.svg + headContact + headRule + letter.svg + side + foot;
};
