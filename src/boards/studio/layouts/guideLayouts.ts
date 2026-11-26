import type { StudioParam, StudioValues } from "../types";
import type { GuideTypeStyle } from "./brandCopy";
import { COLORS_SECTION, colorBlock, colorParams } from "./colorBlock";
import {
  GUIDE_MEASURES,
  PAGE_PARAMS,
  PAGE_SECTION,
  withChrome,
} from "./guideChrome";
import { LOGO_PARAMS, logoPage } from "./guideLogo";
import { DIVIDER_PARAMS, MORE_GUIDE_LAYOUTS } from "./guideMore";
import {
  type Box,
  column,
  faceName,
  folio,
  logoScaleOf,
  pageBody,
  pageTitle,
  runningHead,
  splitShare,
} from "./guideParts";
import {
  cardPage,
  GUIDE_CARD,
  GUIDE_LETTER,
  letterPage,
  STATIONERY_PARAMS,
  STATIONERY_SECTIONS,
} from "./guidePrint";
import { RULE_LAYOUTS } from "./guideRules";
import { photo, rect, setText } from "./layoutKit";
import { type Layout, type LayoutKit, layoutsTool } from "./layoutTool";
import { stacked } from "./tape";

/**
 * Brand Guidelines: the pages a brand book is made of (a cover, the logo,
 * the color, the type, the voice, and pages split left and right between a
 * picture and words), set from the brand kit as the social posts are.
 *
 * Drawn on the pattern brand books share: a numbered running head over each
 * page's title, the color page as one unbroken block of swatches, and the
 * split pages turning the same parts to face either way.
 */

/**
 * The cover's band of color: along the top by default, or the bottom, or a
 * side, or none, as thick as set, in the Decoration color when one is
 * picked (the accent otherwise).
 */
const coverBar = (k: LayoutKit): string => {
  const { c, u, W, H, v } = k;
  const place = String(v.coverBar || "top");
  const t = u * (Number(v.coverBarSize) || 1.2);
  const fill = c.decor ?? c.accent;
  if (place === "bottom") {
    return rect(0, H - t, W, t, fill);
  }
  if (place === "left") {
    return rect(0, 0, t, H, fill);
  }
  if (place === "right") {
    return rect(W - t, 0, t, H, fill);
  }
  return place === "none" ? "" : rect(0, 0, W, t, fill);
};

const isCover = (v: StudioValues) => v.layout === "guide-cover";

/** The cover's own settings: where its band of color goes, and how thick. */
/** Pages that show the logo, for its size setting. */
const HAS_LOGO = new Set(["guide-cover", "guide-logo"]);

const COVER_PARAMS: StudioParam[] = [
  {
    default: 100,
    key: "logoScale",
    label: "Logo size (%)",
    max: 300,
    min: 25,
    step: 5,
    type: "range",
    when: (v) => HAS_LOGO.has(String(v.layout)),
  },
  {
    default: "top",
    key: "coverBar",
    label: "Color band",
    options: [
      { label: "Top edge", value: "top" },
      { label: "Bottom edge", value: "bottom" },
      { label: "Left edge", value: "left" },
      { label: "Right edge", value: "right" },
      { label: "None", value: "none" },
    ],
    type: "select",
    when: isCover,
  },
  {
    default: 1.2,
    key: "coverBarSize",
    label: "Band thickness",
    // Past the margin's width it runs into the cover's words.
    max: 6,
    min: 0.4,
    step: 0.2,
    type: "range",
    when: isCover,
  },
];

const cover: (k: LayoutKit) => string = (k) => {
  const { c, m, u, W, H } = k;
  const logo = u * (k.wide ? 14 : 18) * logoScaleOf(k.v);
  const mark = photo(
    k.image,
    { h: logo, w: logo, x: W - m - logo, y: m },
    c.accent,
    "rect",
    0,
    "contain"
  );
  const head = runningHead(k, m, m, W - m * 3 - logo);
  const titleW = k.wide ? W * 0.7 : W - m * 2;
  const footY = H - m - u * 5;
  // The name sits low on the page, its tagline under it, over the folio.
  const body = setText(k.body, k.v.body ? String(k.v.body) : "", {
    fill: k.c.text ?? c.muted,
    lead: 1.35,
    maxLines: 2,
    size: u * 3.6,
    w: titleW,
    x: m,
    y: 0,
  });
  // The name comes down in size until it, the tagline and the head all fit
  // above the folio: a long name never pushes the tagline onto the rule.
  const top = m + head.h + u * 4;
  const room = Math.min(H * 0.45, footY - u * 7 - body.h - top);
  const probe = pageTitle(k, { h: room, w: titleW, x: m, y: 0 }, u * 16);
  const titleY = Math.max(top, footY - u * 4 - body.h - u * 3 - probe.h);
  const title = pageTitle(k, { h: room, w: titleW, x: m, y: titleY }, u * 16);
  const tagline = setText(k.body, String(k.v.body ?? ""), {
    fill: k.c.text ?? c.muted,
    lead: 1.35,
    maxLines: 2,
    size: u * 3.6,
    w: titleW,
    x: m,
    y: titleY + title.h + u * 3,
  });
  const bar = coverBar(k);
  return (
    bar +
    mark +
    head.svg +
    stacked(
      { w: titleW, x: m, y: titleY },
      u * 3,
      () => title.svg + tagline.svg
    ) +
    folio(k, { h: 0, w: W - m * 2, x: m, y: footY })
  );
};

/** The color page: a narrow head, then the palette to every edge. */
const color: (k: LayoutKit) => string = (k) => {
  const { m, u, W, H } = k;
  const place = k.v.colorPlace;
  // Beside the title: the words in a column, the colors the full height.
  if (place === "right" || place === "left") {
    const col = W * (k.wide ? 0.34 : 0.4);
    const wordsX = place === "right" ? m : W - col + m;
    const head = runningHead(k, wordsX, m, col - m * 2);
    const top = m + (head.h ? head.h + u * 2 : 0);
    const title = pageTitle(
      k,
      { h: H - top - m, w: col - m * 2, x: wordsX, y: top },
      u * 8
    );
    const block = { h: H, w: W - col, x: place === "right" ? col : 0, y: 0 };
    return (
      stacked(
        { w: col - m * 2, x: wordsX, y: m },
        u * 2,
        () => head.svg + title.svg
      ) + colorBlock(k, block, "grid")
    );
  }
  const headH = Math.max(u * 18, H * (k.wide ? 0.22 : 0.17));
  const head = runningHead(k, m, m * 0.7, W - m * 2);
  const top = m * 0.7 + (head.h ? head.h + u * 2 : 0);
  const title = pageTitle(
    k,
    { h: headH - top - u * 2, w: W - m * 2, x: m, y: top },
    u * 8
  );
  return (
    stacked(
      { w: W - m * 2, x: m, y: m * 0.7 },
      u * 2,
      () => head.svg + title.svg
    ) + colorBlock(k, { h: H - headH, w: W, x: 0, y: headH }, "grid")
  );
};

/** A picture (or a block of the brand color) on one side, words on the other. */
const split =
  (side: "left" | "right"): ((k: LayoutKit) => string) =>
  (k) => {
    const { c, m, u, W, H } = k;
    const panelW = W * splitShare(k);
    const panelX = side === "left" ? 0 : W - panelW;
    const panel = photo(
      k.image,
      { h: H, w: panelW, x: panelX, y: 0 },
      c.accent
    );
    const textX = side === "left" ? panelW + m : m;
    const box = { h: H - m * 2, w: W - panelW - m * 2, x: textX, y: m };
    return panel + column(k, box, u * (k.wide ? 9 : 8));
  };

/** The kit's scale, or a plain one so the page still shows a hierarchy. */
const STAND_IN: GuideTypeStyle[] = [
  { face: "headline", name: "Display", size: 72, weight: 800 },
  { face: "headline", name: "Heading", size: 44, weight: 800 },
  { face: "headline", name: "Title", size: 28, weight: 700 },
  { face: "body", name: "Body", size: 17, weight: 400 },
  { face: "body", name: "Caption", size: 13, weight: 400 },
];
const MAX_STYLES = 7;

const scale = (k: LayoutKit, box: Box) => {
  const kit = k.brand?.typeStyles ?? [];
  const styles = (kit.length ? kit : STAND_IN).slice(0, MAX_STYLES);
  const line = k.u * 2.2 + k.u * 2.4;
  const total = styles.reduce((sum, s) => sum + s.size * 1.15, 0);
  // The kit's sizes as they relate, brought down to fit the column.
  const fit = Math.min(
    (k.u * 12) / (styles[0]?.size ?? 1),
    Math.max(0, box.h - line * styles.length) / total
  );
  let { y } = box;
  let svg = "";
  for (const s of styles) {
    const size = Math.max(k.u * 1.6, s.size * fit);
    // A style that would run off the column is left for a taller page.
    if (y + k.u * 3 + size * 1.3 > box.y + box.h) {
      break;
    }
    const label = setText(k.body, `${s.name} · ${s.size}/${s.weight}`, {
      fill: k.c.muted,
      maxLines: 1,
      size: k.u * 2.1,
      track: 0.08,
      upper: true,
      w: box.w,
      x: box.x,
      y,
    });
    const sample = setText(
      s.face === "headline" ? k.head : k.body,
      s.face === "headline" ? "The quick brown fox" : "Set to be read, quietly",
      {
        fill: k.c.ink,
        maxLines: 1,
        size,
        w: box.w,
        x: box.x,
        y: y + label.h + k.u * 0.8,
      }
    );
    y += label.h + k.u * 0.8 + Math.max(sample.h, size) + k.u * 2.4;
    svg += label.svg + sample.svg;
  }
  return svg;
};

const specimen = (k: LayoutKit, box: Box, which: "body" | "head") => {
  const font = which === "head" ? k.head : k.body;
  const ref = which === "head" ? k.v.headFont : k.v.bodyFont;
  const brandRef = which === "head" ? k.brand?.headFont : k.brand?.bodyFont;
  const aa = setText(font, "Aa", {
    fill: k.c.ink,
    keep: true,
    maxH: box.h * 0.5,
    size: k.u * (k.wide ? 13 : 18),
    w: box.w,
    x: box.x,
    y: box.y,
  });
  const name = setText(
    k.body,
    `${which === "head" ? "Display" : "Text"} · ${faceName(ref || brandRef)}`,
    {
      // A small line, like the running head: the same color, not another.
      fill: k.c.kicker ?? k.c.accent,
      maxLines: 1,
      size: k.u * 2.1,
      track: 0.1,
      upper: true,
      w: box.w,
      x: box.x,
      y: box.y + aa.h + k.u * 2,
    }
  );
  const set = setText(
    font,
    "ABCDEFGHIJKLMNOPQRSTUVWXYZ\nabcdefghijklmnopqrstuvwxyz 0123456789",
    {
      fill: k.c.muted,
      lead: 1.3,
      maxH: box.h - aa.h - name.h - k.u * 4,
      size: k.u * 2.4,
      w: box.w,
      x: box.x,
      y: box.y + aa.h + name.h + k.u * 4,
    }
  );
  return aa.svg + name.svg + set.svg;
};

const typography: (k: LayoutKit) => string = (k) => {
  const { m, u, W, H } = k;
  const head = runningHead(k, m, m, W - m * 2);
  const titleY = m + (head.h ? head.h + u * 2 : 0);
  const title = pageTitle(
    k,
    { h: H * 0.16, w: W - m * 2, x: m, y: titleY },
    u * 8
  );
  const top = titleY + title.h + u * 5;
  const rule = rect(
    m,
    top - u * 2.5,
    W - m * 2,
    Math.max(1, u * 0.15),
    k.c.muted
  );
  const bottom = H - m;
  if (k.wide) {
    const col = (W - m * 4) / 3;
    const box = (i: number) => ({
      h: bottom - top,
      w: col,
      x: m + i * (col + m),
      y: top,
    });
    return (
      stacked({ w: W - m * 2, x: m, y: m }, u * 2, () => head.svg + title.svg) +
      rule +
      specimen(k, box(0), "head") +
      specimen(k, box(1), "body") +
      scale(k, box(2))
    );
  }
  const col = (W - m * 3) / 2;
  const specH = (bottom - top) * 0.46;
  return (
    stacked({ w: W - m * 2, x: m, y: m }, u * 2, () => head.svg + title.svg) +
    rule +
    specimen(k, { h: specH, w: col, x: m, y: top }, "head") +
    specimen(k, { h: specH, w: col, x: m * 2 + col, y: top }, "body") +
    scale(k, {
      h: bottom - top - specH - u * 4,
      w: W - m * 2,
      x: m,
      y: top + specH + u * 4,
    })
  );
};

/** The voice: a line said the brand's way, large, and how it speaks. */
const voice: (k: LayoutKit) => string = (k) => {
  const { c, m, u, W, H } = k;
  const head = runningHead(k, m, m, W - m * 2);
  const top = m + (head.h ? head.h + u * 3 : 0);
  const mark = setText(k.head, "“", {
    // A decoration: the Decoration color when one is picked, the accent when not.
    fill: c.decor ?? c.accent,
    size: u * 24,
    w: u * 20,
    x: m - u,
    y: top - u * 4,
  });
  const quoteY = top + u * 10;
  const footY = H - m - u * 5;
  const leftW = k.wide ? W * 0.52 - m : W - m * 2;
  const title = pageTitle(
    k,
    {
      h: k.wide ? footY - quoteY - u * 4 : (footY - quoteY) * 0.5,
      w: leftW,
      x: m,
      y: quoteY,
    },
    u * 9
  );
  const box = k.wide
    ? { h: footY - top - u * 4, w: W - leftW - m * 3, x: leftW + m * 2, y: top }
    : {
        h: footY - u * 4 - (quoteY + title.h + u * 6),
        w: W - m * 2,
        x: m,
        y: quoteY + title.h + u * 6,
      };
  const body = pageBody(k, box);
  return (
    head.svg +
    mark.svg +
    title.svg +
    body.svg +
    folio(k, { h: 0, w: W - m * 2, x: m, y: footY })
  );
};

/** The voice, cut at a sentence so it fits a page. */
const MAX_VOICE = 420;
const voiceOf = (text: string | undefined): string | null => {
  const t = (text ?? "").trim();
  if (!t) {
    return null;
  }
  if (t.length <= MAX_VOICE) {
    return t;
  }
  const cut = t.slice(0, MAX_VOICE);
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf(".\n"));
  return end > 0 ? cut.slice(0, end + 1) : `${cut.trimEnd()}…`;
};

export const GUIDE_LAYOUTS: Layout[] = withChrome(
  [
    {
      brand: (b) => ({ body: b.tagline, headline: b.name, kicker: null }),
      draw: cover,
      id: "guide-cover",
      label: "Guidelines cover",
      picture: "logo",
      words: {
        body: "Fine-art landscape photography from the Upper Midwest.",
        headline: "Northlight Studio",
        kicker: "Brand guidelines · 2026",
      },
    },
    {
      brand: () => ({ body: null, headline: null, kicker: null }),
      draw: logoPage,
      id: "guide-logo",
      label: "Logo page",
      picture: "logo",
      words: {
        body: "Keep clear space around the mark. Set it on the brand's own colors; never on a busy picture.",
        headline: "The mark",
        kicker: "01 · Logo",
      },
    },
    {
      brand: () => ({ headline: null, kicker: null }),
      draw: color,
      id: "guide-color",
      label: "Color page",
      words: { headline: "Color", kicker: "02 · Palette" },
    },
    {
      brand: () => ({ headline: null, kicker: null }),
      draw: typography,
      id: "guide-type",
      label: "Typography page",
      words: { headline: "Typography", kicker: "03 · Type" },
    },
    {
      brand: (b) => ({
        body: voiceOf(b.voice),
        headline: b.headline,
        kicker: null,
      }),
      draw: voice,
      id: "guide-voice",
      label: "Voice page",
      words: {
        body: "Plain words, short sentences. We describe the light and the place, and let the picture do the rest. Never breathless, never salesy.",
        headline: "We say what we saw.",
        kicker: "04 · Voice",
      },
    },
    {
      brand: (b) => ({
        body: b.sentences.slice(0, 2).join(" ") || b.tagline,
        headline: null,
        kicker: null,
      }),
      draw: split("left"),
      id: "guide-split-left",
      label: "Picture left, words right",
      picture: "photo",
      words: {
        body: "Every photograph starts with a walk. We go back to the same shore in every season and wait for the light to say something new.",
        headline: "Who we are",
        kicker: "05 · Story",
      },
    },
    {
      brand: (b) => ({
        body: b.sentences.slice(2, 4).join(" ") || null,
        headline: null,
        kicker: null,
      }),
      draw: split("right"),
      id: "guide-split-right",
      label: "Words left, picture right",
      picture: "photo",
      words: {
        body: "Natural light, real places, room to breathe. Crop for the horizon, not for the subject; leave the sky its share of the frame.",
        headline: "Imagery",
        kicker: "06 · Photography",
      },
    },
    {
      brand: () => ({ body: null, headline: null, kicker: null }),
      draw: cardPage,
      id: GUIDE_CARD,
      label: "Business card page",
      picture: "logo",
      words: {
        body: "Printed at 3.5 × 2 in. The front carries the person; the back carries the brand.",
        headline: "Business card",
        kicker: "07 · Stationery",
      },
    },
    {
      brand: () => ({ body: null, headline: null, kicker: null }),
      draw: letterPage,
      id: GUIDE_LETTER,
      label: "Letterhead page",
      picture: "logo",
      words: {
        body: "Letter or A4. The logo and name head the page, a rule sets them off, and the contact lines sit in the footer.",
        headline: "Letterhead",
        kicker: "08 · Stationery",
      },
    },
    ...MORE_GUIDE_LAYOUTS,
    ...RULE_LAYOUTS,
  ],
  GUIDE_MEASURES
);

export const guideLayoutsTool = layoutsTool({
  blurb:
    "Brand guideline pages from the kit: a cover, the logo, a full color grid, typography, voice, picture-and-words pages split left or right, the business card and the letterhead.",
  extraParams: [
    ...PAGE_PARAMS,
    ...DIVIDER_PARAMS,
    ...COVER_PARAMS,
    ...LOGO_PARAMS,
    ...STATIONERY_PARAMS,
    {
      default: "",
      key: "colorPlace",
      label: "Colors go",
      options: [
        { label: "Below the title", value: "" },
        { label: "Right side", value: "right" },
        { label: "Left side", value: "left" },
      ],
      section: "colors",
      type: "select",
      when: (v) => v.layout === "guide-color",
    },
    ...colorParams((v) => v.layout === "guide-color", "grid"),
  ],
  id: "guide-layouts",
  layouts: GUIDE_LAYOUTS,
  name: "Brand Guidelines",
  pictureLabel: "Logo or photo",
  sections: [PAGE_SECTION, COLORS_SECTION, ...STATIONERY_SECTIONS],
});
