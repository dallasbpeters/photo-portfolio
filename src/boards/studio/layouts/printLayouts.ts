import type { StudioParam, StudioSection, StudioValues } from "../types";
import type { BrandCopy } from "./brandCopy";
import { photo, rect, type SetText, said, setText } from "./layoutKit";
import type { LayoutKit } from "./layoutTool";

/**
 * Print pieces: a business card (front and back, 3.5 × 2 in) and a
 * letterhead (Letter or A4), with the controls a print job needs — which
 * lines show, where the logo sits and how big, left or centred, where the
 * contact block goes, the page's margins.
 *
 * Every size is in the kit's units, so a piece drawn at 300 dpi for print
 * and the same piece shrunk onto a guideline page come out alike.
 */

export const CARD_FRONT = "business-card";
export const CARD_BACK = "business-card-back";
export const LETTERHEAD = "letterhead";

const isCard = (v: StudioValues) =>
  v.layout === CARD_FRONT || v.layout === CARD_BACK;
const isFront = (v: StudioValues) => v.layout === CARD_FRONT;
const isBack = (v: StudioValues) => v.layout === CARD_BACK;
const isLetter = (v: StudioValues) => v.layout === LETTERHEAD;
const isPrint = (v: StudioValues) => isCard(v) || isLetter(v);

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

const SAMPLE = {
  address: "214 Harbor Street, Duluth MN 55802",
  phone: "(612) 555-0142",
};

/** The email a card starts with: at the brand's own site. */
const emailFor = (brand: BrandCopy | null) =>
  `hello@${brand?.site ?? "northlight.studio"}`;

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
    address: line("showAddress", typed(v, "address", SAMPLE.address)),
    email: line("showEmail", typed(v, "email", emailFor(k.brand))),
    name: said(v, "headline"),
    phone: line("showPhone", typed(v, "phone", SAMPLE.phone)),
    site: line("showSite", said(v, "handle")),
    tagline: line("showTagline", said(v, "body")),
    title: line("showTitle", said(v, "kicker")),
  };
};

type Align = "center" | "left";
const alignOf = (v: StudioValues): Align =>
  v.printAlign === "center" ? "center" : "left";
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

/** The front: name, title, contact lines, and the logo where it was put. */
export const cardFront = (k: LayoutKit, words = printWords(k)): string => {
  const { c, m, u, W, H, v } = k;
  const align = alignOf(v);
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
  // Stacked over the name, the logo gives way so the name keeps its room.
  const stacked = place === "top-left" || align === "center";
  const L = stacked
    ? Math.max(0, Math.min(wanted, contactY - m - u * 18 - titleH))
    : wanted;
  const besideLogo = align === "left" && place === "top-right";
  const nameW = besideLogo ? W - m * 3 - L : W - m * 2;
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
  const nameY = m + (stacked && L ? L + u * 4 : 0);
  const textAlign = align === "center" ? "center" : "left";
  const name: SetText = setText(k.head, words.name, {
    align: textAlign,
    fill: c.head ?? c.ink,
    keep: true,
    lead: 1.02,
    maxH: Math.max(u * 4, contactY - nameY - titleH - u * 6),
    size: u * 8,
    w: nameW,
    x: m,
    y: nameY,
  });
  const title = setText(k.body, words.title, {
    align: textAlign,
    fill: c.kicker ?? c.accent,
    maxLines: 1,
    size: titleSize,
    track: 0.12,
    upper: true,
    w: nameW,
    x: m,
    y: nameY + name.h + u * 2,
  });
  const lines = setText(k.body, contact, {
    align: textAlign,
    fill: c.text ?? c.muted,
    lead: 1.4,
    maxH: H - m - (nameY + name.h + title.h + u * 4),
    size: contactSize,
    w: W - m * 2,
    x: m,
    y: contactY,
  });
  const logo = L ? photo(k.image, logoBox, c.muted, "rect", 0, "contain") : "";
  return cardBar(k) + logo + name.svg + title.svg + lines.svg;
};

/** The colour the back is printed in: ink, ground, or the accent. */
const backGroundOf = (c: LayoutKit["c"], back: string): string => {
  if (back === "ink") {
    return c.ink;
  }
  if (back === "ground") {
    return c.ground;
  }
  return c.accent;
};

/** The back: the brand's colour, the logo in the middle, a line under it. */
export const cardBack = (k: LayoutKit, words = printWords(k)): string => {
  const { c, u, W, H, v } = k;
  const back = String(v.backGround || "accent");
  const ground = backGroundOf(c, back);
  const ink = back === "ink" || back === "accent" ? c.ground : c.ink;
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
  const top = Math.max(k.m * 0.5, (H - stackH) / 2);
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
        fill: c.head ?? ink,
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
  return rect(0, 0, W, H, ground) + logo + name.svg + tag.svg;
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

/* ------------------------------------------------------------- settings */

const text = (
  key: string,
  label: string,
  start: (b: BrandCopy | null) => string,
  when = isPrint
): StudioParam => ({
  default: "",
  key,
  label,
  maxLength: 80,
  placeholder: (_v, brand) => start(brand),
  section: "print",
  type: "text",
  when,
});

const toggle = (
  key: string,
  label: string,
  when: (v: StudioValues) => boolean,
  start = true
): StudioParam => ({
  default: start,
  key,
  label,
  section: "print",
  type: "checkbox",
  when,
});

export const PRINT_SECTIONS: StudioSection[] = [
  {
    blurb:
      "Contact lines, which of them show, the logo's place and size, alignment, and the page's margins.",
    id: "print",
    open: true,
    title: "Card & letterhead",
  },
];

export const PRINT_PARAMS: StudioParam[] = [
  text("email", "Email", emailFor),
  text("phone", "Phone", () => SAMPLE.phone),
  text("address", "Address", () => SAMPLE.address),
  toggle("showTitle", "Show title", isFront),
  toggle("showEmail", "Show email", isPrint),
  toggle("showPhone", "Show phone", isPrint),
  toggle("showSite", "Show website", isPrint),
  toggle("showAddress", "Show address", isPrint),
  toggle("showName", "Show name", isBack),
  toggle("showTagline", "Show tagline", isBack),
  {
    default: "left",
    key: "printAlign",
    label: "Alignment",
    options: [
      { label: "Left", value: "left" },
      { label: "Centred", value: "center" },
    ],
    section: "print",
    type: "select",
    when: isFront,
  },
  {
    default: "top-right",
    key: "logoPlace",
    label: "Logo",
    options: [
      { label: "Top right", value: "top-right" },
      { label: "Top left", value: "top-left" },
      { label: "None", value: "none" },
    ],
    section: "print",
    type: "select",
    when: isFront,
  },
  {
    default: 26,
    key: "logoSize",
    label: "Logo size (% of height)",
    max: 60,
    min: 10,
    section: "print",
    type: "range",
    when: isFront,
  },
  {
    default: "none",
    key: "cardBar",
    label: "Colour band",
    options: [
      { label: "None", value: "none" },
      { label: "Top edge", value: "top" },
      { label: "Bottom edge", value: "bottom" },
    ],
    section: "print",
    type: "select",
    when: isFront,
  },
  {
    default: "accent",
    key: "backGround",
    label: "Back colour",
    options: [
      { label: "Accent", value: "accent" },
      { label: "Ink", value: "ink" },
      { label: "Ground", value: "ground" },
    ],
    section: "print",
    type: "select",
    when: isBack,
  },
  {
    default: 40,
    key: "backLogoSize",
    label: "Logo size (% of height)",
    max: 70,
    min: 15,
    section: "print",
    type: "range",
    when: isBack,
  },
  {
    default: "logo-left",
    key: "headerLayout",
    label: "Header",
    options: [
      { label: "Logo left", value: "logo-left" },
      { label: "Logo right", value: "logo-right" },
      { label: "Centred", value: "centred" },
    ],
    section: "print",
    type: "select",
    when: isLetter,
  },
  {
    default: "footer",
    key: "contactPlace",
    label: "Contact block",
    options: [
      { label: "Footer", value: "footer" },
      { label: "Header", value: "header" },
      { label: "Side column", value: "side" },
    ],
    section: "print",
    type: "select",
    when: isLetter,
  },
  toggle("headRule", "Rule under header", isLetter),
  {
    default: 9,
    key: "letterLogo",
    label: "Logo size (% of width)",
    max: 25,
    min: 4,
    section: "print",
    type: "range",
    when: isLetter,
  },
  {
    default: 9,
    key: "pageMargin",
    label: "Margins (% of width)",
    max: 18,
    min: 5,
    section: "print",
    type: "range",
    when: isLetter,
  },
];
