import { photo, rect, said, setText } from "./layoutKit";
import type { LayoutKit } from "./layoutTool";
import {
  blockScale,
  blockShift,
  logoBoxOf,
  movedSvg,
  movedText,
} from "./printBlocks";
import {
  contactAlign,
  contactInk,
  contactJoiner,
  contactText,
  heightOf,
  percent,
  printWords,
  shows,
} from "./printLayouts";

/** The letterhead (Letter or A4): its head, the letter, and the contact block. */

/** Where the letterhead's logo and name start, across the page. */
const letterHeadX = (
  head: string,
  centred: boolean,
  { L, W, gap, m }: { L: number; W: number; gap: number; m: number }
): { logoX: number; nameX: number } => {
  if (centred) {
    return { logoX: (W - L) / 2, nameX: m };
  }
  if (head === "logo-right") {
    return { logoX: W - m - L, nameX: m };
  }
  return { logoX: m, nameX: m + L + gap };
};

/** The contact block in the head, standing opposite the logo. */
const letterHeadContact = (
  k: LayoutKit,
  block: string,
  head: string,
  { m, nameW }: { m: number; nameW: number }
): string => {
  const { u, W } = k;
  const right = head === "logo-right";
  return movedSvg(
    k,
    "Contact",
    () =>
      setText(k.body, block, {
        align: contactAlign(k.v, right ? "left" : "right"),
        fill: contactInk(k),
        lead: 1.45,
        size: u * 2.4 * blockScale(k.v, "Contact"),
        w: W * 0.3,
        x: right ? m + nameW + u * 4 : W - m - W * 0.3,
        y: m,
      }).svg
  );
};

/**
 * The footer's type size, and the height it needs when it is stacked or set
 * at a size of its own; 0 as the layout alone sets it, in its usual strip.
 */
const footSizeOf = (k: LayoutKit, block: string, m: number) => {
  const stack = k.v.printContactRun === "stack";
  const scale = blockScale(k.v, "Contact");
  const size = k.u * 2.4 * scale;
  const height =
    stack || scale !== 1 ? heightOf(k.body, block, size, k.W - m * 2) : 0;
  return { height, size, stack };
};

/** The contact block along the foot, under a thin rule. */
const letterFoot = (
  k: LayoutKit,
  block: string,
  centred: boolean,
  m: number
): string => {
  const { c, u, W, H } = k;
  // Stacked or set larger, the block grows up from the foot of the page.
  const { height, size, stack } = footSizeOf(k, block, m);
  const top = H - m - (height || u * 3.4);
  return movedSvg(k, "Contact", () => {
    const rule =
      k.v.footRule === false
        ? ""
        : rect(m, top - u * 2.6, W - m * 2, Math.max(1, u * 0.12), c.muted);
    return (
      rule +
      setText(k.body, block, {
        align: contactAlign(k.v, centred ? "center" : "left"),
        fill: contactInk(k),
        ...(stack ? {} : { maxLines: 2 }),
        size,
        w: W - m * 2,
        x: m,
        y: top,
      }).svg
    );
  });
};

/** The contact block as a column down the left, beside the letter. */
const letterSide = (
  k: LayoutKit,
  block: string,
  { m, w, y }: { m: number; w: number; y: number }
): string =>
  movedSvg(
    k,
    "Contact",
    () =>
      setText(k.body, block, {
        align: contactAlign(k.v, "left"),
        fill: contactInk(k),
        lead: 1.5,
        maxH: k.H - m - y,
        size: k.u * 2.4 * blockScale(k.v, "Contact"),
        w,
        x: m,
        y,
      }).svg
  );

/** The letterhead: its head, the letter, and the contact block. */
export const letterhead = (k: LayoutKit, words = printWords(k)): string => {
  const { c, u, W, H, v } = k;
  const m = (W * percent(v, "pageMargin", 9)) / 100;
  const head = String(v.headerLayout || "logo-left");
  const where = String(v.contactPlace || "footer");
  const { h: L, w: logoW } = logoBoxOf(
    k,
    (W * percent(v, "letterLogo", 9)) / 100,
    (W - m * 2) * 0.6
  );
  const rule = Math.max(1, u * 0.2);
  const accent = c.decor ?? c.accent;
  const centred = head === "centred";
  const { logoX, nameX } = letterHeadX(head, centred, {
    gap: L ? u * 4 : 0,
    L: logoW,
    m,
    W,
  });
  const logo = L
    ? movedSvg(k, "Logo", () =>
        photo(
          k.image,
          { h: L, w: logoW, x: logoX, y: m },
          c.muted,
          "rect",
          0,
          "contain"
        )
      )
    : "";
  const block = contactText(
    words,
    contactJoiner(v, "   ·   ", where === "footer")
  );
  // The contact block is set at one size wherever it stands.
  const contactSize = u * 2.4 * blockScale(v, "Contact");
  // The name beside the logo, or under it when the head is centred.
  const nameScale = blockScale(v, "Name");
  const nameW = centred ? W - m * 2 : W - m * 3 - logoW - W * 0.3;
  // With no logo to stand beside, the name has a line of its own.
  const beside = L || u * 5.2 * nameScale;
  const name = movedText(k, "Name", () =>
    setText(k.head, words.name, {
      align: centred ? "center" : "left",
      fill: c.head ?? c.ink,
      keep: true,
      maxH: (centred ? u * 8 : beside) * Math.max(1, nameScale),
      size: u * 4.6 * nameScale,
      w: nameW,
      x: nameX,
      y: centred ? m + L + u * 3 : m + beside / 2 - u * 2.6 * nameScale,
    })
  );
  const inHead = where === "header" && !centred;
  const headContactH = inHead
    ? heightOf(k.body, block, contactSize, W * 0.3, 1.45)
    : 0;
  const headBottom = Math.max(
    centred ? m + L + u * 3 + name.h : m + beside,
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
  // A footer set larger, or stacked, takes the room it needs.
  const footerH =
    where === "footer"
      ? Math.max(u * 10, footSizeOf(k, block, m).height + u * 6)
      : 0;
  const sideW = where === "side" ? W * 0.22 : 0;
  const bodyX = m + (sideW ? sideW + u * 5 : 0);
  const bodyY = ruleY + u * 10;
  const down = blockShift(k, "Letter").y;
  const letter = movedText(k, "Letter", () =>
    setText(k.body, said(v, "kicker"), {
      fill: c.text ?? c.muted,
      lead: 1.55,
      maxH: Math.max(u * 4, H - m - footerH - bodyY - down),
      size: u * 2.6 * blockScale(v, "Letter"),
      w: W - m - bodyX,
      x: bodyX,
      y: bodyY,
    })
  );
  const side =
    where === "side" ? letterSide(k, block, { m, w: sideW, y: bodyY }) : "";
  const foot = where === "footer" ? letterFoot(k, block, centred, m) : "";
  return logo + name.svg + headContact + headRule + letter.svg + side + foot;
};
