import { isRich } from "../../../../config/richText";
import {
  photo,
  rect,
  type SetText,
  said,
  setText,
  type TextStyle,
} from "./layoutKit";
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
import {
  band,
  bandAuto,
  bandGrow,
  blockBack,
  nameAlign,
  nameIsLow,
  panelAuto,
  partInk,
  ruleWeight,
} from "./printLetterParts";
import { personBlock, personHeight } from "./printLetterPerson";
import { setRichLetter } from "./printLetterRich";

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

/** A block of words standing on its own background, when it has one. */
const backed = (
  k: LayoutKit,
  block: "Contact" | "Name",
  set: SetText,
  y: number
): SetText => ({
  ...set,
  svg:
    blockBack(
      k,
      block,
      set.ink ? { h: set.h, w: set.ink.w, x: set.ink.x, y } : null
    ) + set.svg,
});

/**
 * The contact block on its background: the person's name and role, when
 * typed, and under them the contact lines.
 */
const contactSet = (k: LayoutKit, block: string, style: TextStyle): string => {
  const who = personBlock(k, {
    align: style.align ?? "left",
    w: style.w,
    x: style.x,
    y: style.y,
  });
  const lines = setText(k.body, block, {
    ...style,
    ...(style.maxH === undefined
      ? {}
      : { maxH: Math.max(0, style.maxH - who.h) }),
    y: style.y + who.h,
  });
  const inks = [who.ink, lines.ink].flatMap((ink) => (ink ? [ink] : []));
  const left = Math.min(...inks.map((ink) => ink.x));
  const right = Math.max(...inks.map((ink) => ink.x + ink.w));
  const box = inks.length
    ? { h: who.h + lines.h, w: right - left, x: left, y: style.y }
    : null;
  return blockBack(k, "Contact", box) + who.svg + lines.svg;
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
  return movedSvg(k, "Contact", () =>
    contactSet(k, block, {
      align: contactAlign(k.v, right ? "left" : "right"),
      fill: contactInk(k),
      lead: 1.45,
      size: u * 2.4 * blockScale(k.v, "Contact"),
      w: W * 0.3,
      x: right ? m + nameW + u * 4 : W - m - W * 0.3,
      y: m,
    })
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

/** A rule across the page, between the margins or, asked, edge to edge. */
const edgeRule = (
  k: LayoutKit,
  key: string,
  { color, h, m, y }: { color: string; h: number; m: number; y: number }
): string => {
  const bleed = k.v[`${key}Bleed`] === true;
  return rect(
    bleed ? 0 : m,
    y,
    bleed ? k.W : k.W - m * 2,
    h,
    partInk(k.v, `${key}Color`, color)
  );
};

/** The name's type size, wherever it stands. */
const nameSizeOf = (k: LayoutKit) => k.u * 4.6 * blockScale(k.v, "Name");

interface Foot {
  /** Where the contact lines start, down the page. */
  contactTop: number;
  /** Whether anything stands in the footer at all. */
  has: boolean;
  /** Where the name starts, when it is in the footer. */
  nameTop: number;
  /** Where the footer's words start: the name, or else the contact lines. */
  top: number;
}

/**
 * The footer, from the foot of the page up: the contact lines, when they
 * are here, and over them the name, when it is. With the contact lines
 * alone it is the strip the layout always had.
 */
const footOf = (
  k: LayoutKit,
  block: string,
  m: number,
  where: string
): Foot => {
  // The person's name and role stand over the contact lines.
  const contactH =
    where === "footer"
      ? (footSizeOf(k, block, m).height || k.u * 3.4) +
        personHeight(k, k.W - m * 2)
      : 0;
  const nameH = nameIsLow(k.v) ? nameSizeOf(k) * 1.3 : 0;
  const gap = contactH && nameH ? k.u * 2.4 : 0;
  const contactTop = k.H - m - contactH;
  const top = contactTop - gap - nameH;
  return { contactTop, has: contactH + nameH > 0, nameTop: top, top };
};

/** The footer: a thin rule, and under it the contact block when it is here. */
const letterFoot = (
  k: LayoutKit,
  block: string,
  {
    centred,
    foot,
    m,
    where,
  }: {
    centred: boolean;
    foot: Foot;
    m: number;
    where: string;
  }
): string => {
  const { c, u, W } = k;
  if (!foot.has) {
    return "";
  }
  const lines = where === "footer";
  // Stacked or set larger, the block grows up from the foot of the page.
  const { size, stack } = footSizeOf(k, block, m);
  // The rule moves with what stands under it.
  return movedSvg(k, lines ? "Contact" : "Name", () => {
    const rule =
      k.v.footRule === false
        ? ""
        : edgeRule(k, "footRule", {
            color: c.muted,
            h: ruleWeight(k, "footRule", Math.max(1, u * 0.12)),
            m,
            y: foot.top - u * 2.6,
          });
    return lines
      ? rule +
          contactSet(k, block, {
            align: contactAlign(k.v, centred ? "center" : "left"),
            fill: contactInk(k),
            ...(stack ? {} : { maxLines: 2 }),
            size,
            w: W - m * 2,
            x: m,
            y: foot.contactTop,
          })
      : rule;
  });
};

/** The contact block as a column down the left, beside the letter. */
const letterSide = (
  k: LayoutKit,
  block: string,
  { bottom, m, w, y }: { bottom: number; m: number; w: number; y: number }
): string =>
  movedSvg(k, "Contact", () =>
    contactSet(k, block, {
      align: contactAlign(k.v, "left"),
      fill: contactInk(k),
      lead: 1.5,
      maxH: bottom - y,
      size: k.u * 2.4 * blockScale(k.v, "Contact"),
      w,
      x: m,
      y,
    })
  );

/**
 * The letter: plain words set as they always were, or, with any formatting
 * from the editor, set run by run (printLetterRich.ts).
 */
const letterText = (
  k: LayoutKit,
  box: {
    fill: string;
    lead: number;
    maxH: number;
    size: number;
    w: number;
    x: number;
    y: number;
  }
) => {
  const words = said(k.v, "kicker");
  return isRich(words)
    ? setRichLetter(k.body, words, box, k.v, k.brand?.bodyFont ?? undefined)
    : setText(k.body, words, box);
};

/** The logo in the head, on its background when it has one. */
const letterLogo = (
  k: LayoutKit,
  box: { h: number; w: number; x: number; y: number }
): string =>
  box.h
    ? movedSvg(
        k,
        "Logo",
        () =>
          blockBack(k, "Logo", box) +
          photo(k.image, box, k.c.muted, "rect", 0, "contain")
      )
    : "";

/**
 * The company name: in the header, beside the logo or under it when the
 * head is centred; or in the footer, over the contact lines. `bottom` is
 * where the logo and the name end in the head.
 */
const letterName = (
  k: LayoutKit,
  words: string,
  g: {
    centred: boolean;
    foot: Foot;
    L: number;
    logoW: number;
    m: number;
    nameX: number;
  }
) => {
  const { c, u, W, v } = k;
  const scale = blockScale(v, "Name");
  const low = nameIsLow(v);
  const nameW = g.centred ? W - g.m * 2 : W - g.m * 3 - g.logoW - W * 0.3;
  // With no logo to stand beside, the name has a line of its own.
  const beside = g.L || (low ? 0 : u * 5.2 * scale);
  const headY = g.centred
    ? g.m + g.L + u * 3
    : g.m + beside / 2 - u * 2.6 * scale;
  const box = low
    ? { maxH: nameSizeOf(k) * 1.4, w: W - g.m * 2, x: g.m, y: g.foot.nameTop }
    : {
        maxH: (g.centred ? u * 8 : beside) * Math.max(1, scale),
        w: nameW,
        x: g.nameX,
        y: headY,
      };
  const set = movedText(k, "Name", () =>
    backed(
      k,
      "Name",
      setText(k.head, words, {
        ...box,
        align: nameAlign(v, g.centred ? "center" : "left"),
        fill: partInk(v, "printNameColor", c.head ?? c.ink),
        keep: true,
        size: nameSizeOf(k),
      }),
      box.y
    )
  );
  const under = low ? 0 : u * 3 + set.h;
  return {
    bottom: g.centred ? g.m + g.L + under : g.m + beside,
    nameW,
    svg: set.svg,
  };
};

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
  const centred = head === "centred";
  const { logoX, nameX } = letterHeadX(head, centred, {
    gap: L ? u * 4 : 0,
    L: logoW,
    m,
    W,
  });
  const logo = letterLogo(k, { h: L, w: logoW, x: logoX, y: m });
  const block = contactText(
    words,
    contactJoiner(v, "   ·   ", where === "footer")
  );
  const foot = footOf(k, block, m, where);
  const name = letterName(k, words.name, { centred, foot, L, logoW, m, nameX });
  // In the head, the contact block stands opposite the logo, at one size
  // wherever it stands.
  const inHead = where === "header" && !centred;
  const headContactH = inHead
    ? heightOf(
        k.body,
        block,
        u * 2.4 * blockScale(v, "Contact"),
        W * 0.3,
        1.45
      ) + personHeight(k, W * 0.3)
    : 0;
  const headContact = inHead
    ? letterHeadContact(k, block, head, { m, nameW: name.nameW })
    : "";
  const ruleY = Math.max(name.bottom, m + headContactH) + u * 4;
  const headRuleH = ruleWeight(k, "headRule", Math.max(1, u * 0.2));
  const headRule = shows(v, "headRule")
    ? edgeRule(k, "headRule", {
        color: c.decor ?? c.accent,
        h: headRuleH,
        m,
        y: ruleY,
      })
    : "";
  // A footer set larger, stacked, or with a name in it takes the room it
  // needs.
  const footerH = foot.has ? Math.max(u * 10, H - m - foot.top + u * 6) : 0;
  const bodyBottom = H - m - footerH;
  const sideW = where === "side" ? (W * percent(v, "sideWidth", 22)) / 100 : 0;
  const bodyX = m + (sideW ? sideW + u * 5 : 0);
  const bodyY = ruleY + u * 10;
  const letter = movedText(k, "Letter", () =>
    letterText(k, {
      fill: partInk(v, "printLetterColor", c.text ?? c.muted),
      lead: percent(v, "printLetterLead", 1.55),
      maxH: Math.max(u * 4, bodyBottom - bodyY - blockShift(k, "Letter").y),
      size: u * 2.6 * blockScale(v, "Letter"),
      w: W - m - bodyX,
      x: bodyX,
      y: bodyY,
    })
  );
  const side = sideW
    ? letterSide(k, block, { bottom: bodyBottom, m, w: sideW, y: bodyY })
    : "";
  const footer = letterFoot(k, block, { centred, foot, m, where });
  const behind = letterBands(k, {
    bodyBottom,
    bodyX,
    bodyY,
    foot,
    m,
    ruleBottom: ruleY + headRuleH,
    sideW,
    where,
  });
  return (
    behind +
    logo +
    headContact +
    headRule +
    letter.svg +
    side +
    footer +
    name.svg
  );
};

/**
 * What each section draws behind itself, when asked: a band behind the
 * header, the side column or the footer, a panel behind the letter, and a
 * line beside the side column. Nothing at all with none of them on.
 */
const letterBands = (
  k: LayoutKit,
  at: {
    bodyBottom: number;
    bodyX: number;
    bodyY: number;
    foot: Foot;
    m: number;
    ruleBottom: number;
    sideW: number;
    where: string;
  }
): string => {
  const { c, u, W, H, v } = k;
  const tint = bandAuto(c);
  const head = band(
    v,
    "headBand",
    { h: at.ruleBottom + bandGrow(v, "headBandGrow", H), w: W, x: 0, y: 0 },
    tint
  );
  const pad = u * 3;
  const panel = movedSvg(k, "Letter", () =>
    band(
      v,
      "letterPanel",
      {
        h: at.bodyBottom - at.bodyY + pad * 2,
        w: W - at.m - at.bodyX + pad * 2,
        x: at.bodyX - pad,
        y: at.bodyY - pad,
      },
      panelAuto(c)
    )
  );
  const footY = at.foot.top - u * 2.6 - bandGrow(v, "footBandGrow", H);
  const footBand = at.foot.has
    ? band(v, "footBand", { h: H - footY, w: W, x: 0, y: footY }, tint)
    : "";
  if (at.where !== "side") {
    return head + footBand + panel;
  }
  const edge = at.m + at.sideW + u * 2.5;
  const top = v.sideBandFull === true ? 0 : at.bodyY - u * 4;
  const line =
    v.sideRule === true
      ? rect(
          edge,
          at.bodyY,
          ruleWeight(k, "sideRule", Math.max(1, u * 0.12)),
          at.bodyBottom - at.bodyY,
          partInk(v, "sideRuleColor", c.muted)
        )
      : "";
  return (
    head +
    band(v, "sideBand", { h: H - top, w: edge, x: 0, y: top }, tint) +
    footBand +
    line +
    panel
  );
};
