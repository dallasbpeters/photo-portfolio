import type { StudioParam, StudioSection, StudioValues } from "../types";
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

/** A hairline across the page's measure, in the quiet ink. */
const hairline = (k: LayoutKit, y: number) =>
  rect(k.m, y, k.W - k.m * 2, Math.max(1, k.u * 0.12), k.c.muted);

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
const barHeader = (k: LayoutKit): string => {
  const { m, u, W } = k;
  const y = m * 0.32;
  const name = setText(k.head, brandName(k), {
    fill: k.c.head ?? k.c.ink,
    maxLines: 1,
    size: u * 2.2,
    track: 0.04,
    w: W / 2 - m,
    x: m,
    y,
  });
  const number = small(
    k,
    said(k.v, "pageNumber"),
    W / 2,
    y + u * 0.2,
    W / 2 - m,
    "right"
  );
  return name.svg + number.svg + hairline(k, y + u * 3.6);
};

/**
 * A large page number in the corner, and the page's topics in one row to
 * its left, all inside the top margin.
 */
const indexHeader = (k: LayoutKit): string => {
  const { m, u, W } = k;
  const size = Math.min(u * 5, m * 0.62);
  const numberW = u * 12;
  const top = (m - size) / 2;
  const number = setText(k.head, said(k.v, "pageNumber"), {
    align: "right",
    fill: k.c.head ?? k.c.ink,
    maxLines: 1,
    size,
    w: numberW,
    x: W - m - numberW,
    y: top,
  });
  const topics = lines(said(k.v, "pageNav")).slice(0, 4);
  const slot = u * 19;
  const right = W - m - numberW - u * 3;
  const row = topics
    .map(
      (topic, i) =>
        small(
          k,
          topic,
          right - (topics.length - i) * slot,
          top + size / 2 - u,
          slot - u * 2,
          "right"
        ).svg
    )
    .join("");
  return number.svg + row;
};

/** The brand on the left, the number on the right, a rule above. */
const folio = (k: LayoutKit): string => {
  const { H, m, u, W } = k;
  const y = H - m * 0.62;
  return (
    hairline(k, y - u * 1.4) +
    small(k, brandName(k), m, y, W / 2 - m).svg +
    small(k, said(k.v, "pageNumber"), W / 2, y, W / 2 - m, "right").svg
  );
};

/** The header and footer a page's settings ask for, over the page. */
export const pageChrome = (k: LayoutKit): string => {
  if (BLEEDS.has(String(k.v.layout))) {
    return "";
  }
  let header = "";
  if (k.v.pageHeader === "bar") {
    header = barHeader(k);
  } else if (k.v.pageHeader === "index") {
    header = indexHeader(k);
  }
  return header + (k.v.pageFooter === "folio" ? folio(k) : "");
};

/** Every guideline page drawn with its frame over it. */
export const withChrome = (layouts: Layout[]): Layout[] =>
  layouts.map((layout) => ({
    ...layout,
    draw: (k: LayoutKit) => layout.draw(k) + pageChrome(k),
  }));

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
