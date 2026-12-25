import type { StudioParam, StudioSection, StudioValues } from "../types";
import { splitShare } from "./guideParts";
import { rect, said, setText } from "./layoutKit";
import type { Layout, LayoutKit } from "./layoutTool";

/**
 * The frame brand books put round every page, set in the page's margins so
 * the page itself never moves: a header (the brand's name and the page's
 * number on a hairline, or a large page number with the page's topics
 * beside it), and a footer (the brand and the number under a hairline).
 * Each is a setting, off to start, so a page reads as it did until asked.
 */

/** Pages that run to every edge and take no frame. */
const BLEEDS = new Set(["guide-divider", "guide-cover", "guide-closing"]);

const brandName = (k: LayoutKit): string =>
  k.brand?.name || said(k.v, "handle") || "";

const lines = (text: string): string[] =>
  text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

/**
 * Where the frame may go: the span of the page's words, and whether the top
 * and the foot are clear of pictures. A page that bleeds a picture to one
 * side keeps its frame on the words' side.
 */
export interface Measure {
  foot: boolean;
  head: boolean;
  w: number;
  x: number;
}

const fullMeasure = (k: LayoutKit): Measure => ({
  foot: true,
  head: true,
  w: k.W - k.m * 2,
  x: k.m,
});

/** How far the page moves in when it has a header or a footer. */
const ROOM = 4.5;

/** A hairline across the measure, in the quiet ink. */
const hairline = (k: LayoutKit, at: Measure, y: number) =>
  rect(at.x, y, at.w, Math.max(1, k.u * 0.12), k.c.muted);

const small = (
  k: LayoutKit,
  text: string,
  x: number,
  y: number,
  w: number,
  align: "left" | "right" = "left"
) =>
  setText(k.body, text, {
    align,
    fill: k.c.muted,
    maxLines: 1,
    size: k.u * 1.9,
    track: 0.12,
    upper: true,
    w,
    x,
    y,
  });

/** The brand on the left, the page's number on the right, a rule under. */
const barHeader = (k: LayoutKit, at: Measure): string => {
  const { m, u } = k;
  const y = m - u * ROOM - u * 1.2;
  const name = setText(k.head, brandName(k), {
    fill: k.c.head ?? k.c.ink,
    maxLines: 1,
    size: u * 2.2,
    track: 0.04,
    w: at.w / 2,
    x: at.x,
    y,
  });
  const number = small(
    k,
    said(k.v, "pageNumber"),
    at.x + at.w / 2,
    y + u * 0.2,
    at.w / 2,
    "right"
  );
  return name.svg + number.svg + hairline(k, at, y + u * 3.4);
};

/**
 * A large page number at the right of the measure, and the page's topics in
 * one row to its left; a topic with no room is left off rather than run
 * over a picture.
 */
const indexHeader = (k: LayoutKit, at: Measure): string => {
  const { m, u } = k;
  const size = u * 4.4;
  const numberW = u * 10;
  const top = m - u * ROOM - u * 2.6;
  const number = setText(k.head, said(k.v, "pageNumber"), {
    align: "right",
    fill: k.c.head ?? k.c.ink,
    maxLines: 1,
    size,
    w: numberW,
    x: at.x + at.w - numberW,
    y: top,
  });
  const right = at.x + at.w - numberW - u * 2;
  // The topics share the room left of the number; one too narrow to read
  // is left off rather than run over a picture.
  const all = lines(said(k.v, "pageNav")).slice(0, 4);
  const fits = Math.floor((right - at.x) / (u * 9));
  const topics = all.slice(0, Math.max(0, fits));
  const slot = topics.length ? (right - at.x) / topics.length : 0;
  const row = topics
    .map(
      (topic, i) =>
        small(
          k,
          topic,
          right - (topics.length - i) * slot,
          top + size / 2 - u,
          slot - u,
          "right"
        ).svg
    )
    .join("");
  return number.svg + row;
};

/** The brand on the left, the number on the right, a rule above. */
const folio = (k: LayoutKit, at: Measure): string => {
  const { H, m, u } = k;
  const rule = H - m + u * ROOM + u * 0.6;
  const y = rule + u * 1.4;
  return (
    hairline(k, at, rule) +
    small(k, brandName(k), at.x, y, at.w / 2).svg +
    small(k, said(k.v, "pageNumber"), at.x + at.w / 2, y, at.w / 2, "right").svg
  );
};

const framedBy = (v: StudioValues) =>
  !BLEEDS.has(String(v.layout)) && Boolean(v.pageHeader || v.pageFooter);

/** The header and footer a page's settings ask for, over the page. */
export const pageChrome = (
  k: LayoutKit,
  at: Measure = fullMeasure(k)
): string => {
  if (!framedBy(k.v)) {
    return "";
  }
  let header = "";
  if (at.head && k.v.pageHeader === "bar") {
    header = barHeader(k, at);
  } else if (at.head && k.v.pageHeader === "index") {
    header = indexHeader(k, at);
  }
  return header + (at.foot && k.v.pageFooter === "folio" ? folio(k, at) : "");
};

/**
 * Every guideline page drawn with its frame. With a header or a footer the
 * page moves in from every edge to make room, so the frame never sits on
 * the page's own words; the frame keeps to the page's measure.
 */
export const withChrome = (
  layouts: Layout[],
  measures: Record<string, (k: LayoutKit) => Measure> = {}
): Layout[] =>
  layouts.map((layout) => ({
    ...layout,
    draw: (k: LayoutKit) => {
      if (!framedBy(k.v)) {
        return layout.draw(k);
      }
      const roomy = { ...k, m: k.m + k.u * ROOM };
      const at = measures[layout.id]?.(roomy) ?? fullMeasure(roomy);
      return layout.draw(roomy) + pageChrome(roomy, at);
    },
  }));

/** Where the frame goes on pages that bleed a picture to one side. */
export const GUIDE_MEASURES: Record<string, (k: LayoutKit) => Measure> = {
  "guide-logo": (k): Measure =>
    k.wide
      ? { foot: true, head: true, w: k.W * 0.4 - k.m * 2, x: k.W * 0.6 + k.m }
      : { foot: true, head: false, w: k.W - k.m * 2, x: k.m },
  "guide-photography": (k): Measure =>
    k.wide
      ? { foot: true, head: true, w: k.W * 0.3 - k.m, x: k.m }
      : { foot: false, head: true, w: k.W - k.m * 2, x: k.m },
  "guide-split-left": (k): Measure => {
    const panelW = k.W * splitShare(k);
    return {
      foot: true,
      head: true,
      w: k.W - panelW - k.m * 2,
      x: panelW + k.m,
    };
  },
  "guide-split-right": (k): Measure => ({
    foot: true,
    head: true,
    w: k.W - k.W * splitShare(k) - k.m * 2,
    x: k.m,
  }),
};

export const PAGE_SECTION: StudioSection = {
  blurb:
    "The frame round the page, as brand books set it: a header and a footer in the margins, the page's number, and titles set large in capitals.",
  id: "page",
  open: true,
  title: "Page",
};

const framed = (v: StudioValues) => !BLEEDS.has(String(v.layout));

export const PAGE_PARAMS: StudioParam[] = [
  {
    default: "",
    key: "pageHeader",
    label: "Header",
    options: [
      { label: "None", value: "" },
      { label: "Brand and page number, ruled", value: "bar" },
      { label: "Large page number, topics beside", value: "index" },
    ],
    section: "page",
    type: "select",
    when: framed,
  },
  {
    default: "",
    key: "pageFooter",
    label: "Footer",
    options: [
      { label: "None", value: "" },
      { label: "Brand and page number, ruled", value: "folio" },
    ],
    section: "page",
    type: "select",
    when: framed,
  },
  {
    default: "",
    key: "pageNumber",
    label: "Page number",
    maxLength: 8,
    placeholder: () => "07",
    section: "page",
    type: "text",
    when: (v) => framed(v) && Boolean(v.pageHeader || v.pageFooter),
  },
  {
    default: "",
    key: "pageNav",
    label: "Topics beside the number (one a line)",
    maxLength: 200,
    multiline: true,
    placeholder: () => "Code colors\nLogo on color\nScaling",
    section: "page",
    type: "text",
    when: (v) => framed(v) && v.pageHeader === "index",
  },
  {
    default: "",
    key: "titleStyle",
    label: "Title",
    options: [
      { label: "The page's own", value: "" },
      { label: "Display: huge, tight, in capitals", value: "display" },
    ],
    section: "page",
    type: "select",
    when: framed,
  },
];
