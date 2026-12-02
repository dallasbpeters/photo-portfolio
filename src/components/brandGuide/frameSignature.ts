import {
  esc,
  fontStack,
  hrefOf,
  link,
  type SignatureFields,
  shownSite,
  telHref,
} from "../../../config/emailSignature.js";
import { blocksOf, type Run } from "../../../config/richText.js";
import { textStyleCss } from "../../../config/textStyle.js";
import type { Box } from "../../boards/creative/creativeModel";
import { rotationOf } from "../../boards/creative/rotate";
import { isDrawingConfig } from "../../boards/drawing/drawing";
import { fillImageOf } from "../../boards/drawing/shapePaint";
import { currentImageUrl } from "../../boards/itemOutput";
import type { BoardItem } from "../../types";

/**
 * A canvas frame as an email signature: the frame the guide's Email
 * signature slot holds, turned into what mail clients keep.
 *
 * Mail clients don't place things by position, so the layers are read as
 * rows and columns (cut where nothing crosses the gap, again and again) and
 * written as nested presentation tables with inline styles on the cells,
 * the gaps as padding. Text keeps its size, weight, color, line height,
 * tracking and alignment, its face first in an Arial fallback stack. A
 * rectangle with a fill or a border holds the layers inside it as a colored
 * cell; a thin one or a line is a rule. Pictures are hosted images with
 * width and height set. {name} {title} {phone} {email} {website} in any text
 * are filled from the guide's fields, and an email, phone or website becomes
 * a link. Rotation, other shapes, effects and overlaps don't survive email,
 * and each one dropped is named in the warnings.
 */

export interface FrameSignatureOptions {
  fields: SignatureFields;
  /** Text with no color of its own. */
  ink: string;
  /** The PNG the site serves for the kit's logo, and the logo it stands for. */
  logo: { png: string; source: string } | null;
  /** Where root-relative picture addresses live. */
  origin: string;
}

export interface FrameSignature {
  height: number;
  html: string;
  text: string;
  warnings: string[];
  width: number;
}

/** Wider than this and most mail clients scroll or squash it. */
export const MAX_SIGNATURE_WIDTH = 600;

interface Node {
  box: Box;
  children: Node[];
  item: BoardItem;
}

interface Ctx extends FrameSignatureOptions {
  lines: string[];
  scale: number;
  warnings: Set<string>;
}

const PANEL_TOOLS = new Set(["rect", "rounded", "squircle"]);
const RULE_TOOLS = new Set(["line", "arrow"]);
const THIN = 4;
const TOKEN = /\{\{?\s*(name|title|phone|email|website)\s*\}?\}/gi;
const HAS_TOKEN = new RegExp(TOKEN.source, "i");
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/;
const WEB = /(?:https?:\/\/|www\.)[^\s<>"]+/i;
const AUTO_LINK = new RegExp(`(${EMAIL.source})|(${WEB.source})`, "gi");
const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const RGB =
  /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)(?:[\s,/]+([\d.]+%?))?\s*\)$/i;
const PALETTE = /^var\(--[\w-]+,\s*(#[0-9a-f]{3,8})\s*\)$/i;
const SVG = /\.svg(?:[?#]|$)|^data:image\/svg/i;
const QUOTES = /["']/g;

const px = (n: number) => Math.max(0, Math.round(n));

/** Any color a layer holds, as #rrggbb; null for none or see-through. */
export const hexOf = (value: unknown): string | null => {
  if (typeof value !== "string") {
    return null;
  }
  const v = value.trim().replace(PALETTE, "$1");
  const hex = HEX.exec(v)?.[1];
  if (hex) {
    const full =
      hex.length === 3
        ? [...hex].map((c) => c + c).join("")
        : hex.slice(0, 6).toLowerCase();
    return hex.length === 8 && hex.slice(6) === "00" ? null : `#${full}`;
  }
  const rgb = RGB.exec(v);
  if (!rgb || rgb[4] === "0" || rgb[4] === "0%") {
    return null;
  }
  return `#${[rgb[1], rgb[2], rgb[3]]
    .map((n) => Math.min(255, Number(n)).toString(16).padStart(2, "0"))
    .join("")}`;
};

const table = (inner: string, width?: number, style = "") =>
  `<table role="presentation" cellpadding="0" cellspacing="0" border="0"${width ? ` width="${width}"` : ""} style="border-collapse:collapse;${width ? `width:${width}px;` : ""}${style}">${inner}</table>`;

const spacer = (width: number) =>
  `<td width="${width}" style="width:${width}px;font-size:0;line-height:0;">&nbsp;</td>`;

const bounds = (nodes: Node[]): Box => {
  const x = Math.min(...nodes.map((n) => n.box.x));
  const y = Math.min(...nodes.map((n) => n.box.y));
  return {
    height: Math.max(...nodes.map((n) => n.box.y + n.box.height)) - y,
    width: Math.max(...nodes.map((n) => n.box.x + n.box.width)) - x,
    x,
    y,
  };
};

/** Runs of layers along one axis, split wherever no layer crosses the gap. */
const runsAlong = (nodes: Node[], axis: "x" | "y"): Node[][] => {
  const size = axis === "x" ? "width" : "height";
  const sorted = [...nodes].sort((a, b) => a.box[axis] - b.box[axis]);
  const groups: Node[][] = [];
  let end = Number.NEGATIVE_INFINITY;
  for (const node of sorted) {
    const last = groups.at(-1);
    if (last && node.box[axis] < end - 1) {
      last.push(node);
    } else {
      groups.push([node]);
    }
    end = Math.max(end, node.box[axis] + node.box[size]);
  }
  return groups;
};

const drawingOf = (item: BoardItem) =>
  item.kind === "drawing" && isDrawingConfig(item.config) ? item.config : null;

/** A rectangle with a solid fill or a border: it can hold other layers. */
const isPanel = (item: BoardItem): boolean => {
  const d = drawingOf(item);
  return Boolean(
    d &&
      PANEL_TOOLS.has(d.tool) &&
      !fillImageOf(d) &&
      (hexOf(d.fill) || (hexOf(d.stroke) && (d.strokeWidth ?? 0) > 0))
  );
};

const inside = (inner: Box, outer: Box) =>
  inner.x >= outer.x - 1 &&
  inner.y >= outer.y - 1 &&
  inner.x + inner.width <= outer.x + outer.width + 1 &&
  inner.y + inner.height <= outer.y + outer.height + 1;

/** Each layer under the smallest panel behind it that holds it. */
const treeOf = (nodes: Node[]): Node[] => {
  const roots: Node[] = [];
  nodes.forEach((node, i) => {
    const [parent] = nodes
      .slice(0, i)
      .filter((p) => isPanel(p.item) && inside(node.box, p.box))
      .sort((a, b) => a.box.width * a.box.height - b.box.width * b.box.height);
    (parent ? parent.children : roots).push(node);
  });
  return roots;
};

const cellStyle = (item: BoardItem, ctx: Ctx) => {
  const css = textStyleCss(item);
  const size = Math.max(9, Math.round(css.fontSize * ctx.scale));
  const face = css.fontFamily?.split(",")[0]?.replace(QUOTES, "").trim();
  const tracking = Number.parseFloat(css.letterSpacing);
  const rules = [
    `font-family:${fontStack(face && !face.startsWith("var(") ? face : null)}`,
    `font-size:${size}px`,
    `line-height:${Math.round(size * css.lineHeight)}px`,
    `font-weight:${css.fontWeight}`,
    `color:${hexOf(css.color) ?? ctx.ink}`,
    css.fontStyle === "italic" ? "font-style:italic" : "",
    Number.isFinite(tracking) && tracking !== 0
      ? `letter-spacing:${Math.round(tracking * size * 10) / 10}px`
      : "",
    css.textTransform === "none" ? "" : `text-transform:${css.textTransform}`,
    css.textAlign ? `text-align:${css.textAlign}` : "",
    hexOf(css.backgroundColor)
      ? `background-color:${hexOf(css.backgroundColor)};padding:${px(
          Number.parseFloat(css.padding ?? "0") * size
        )}px`
      : "",
  ];
  return {
    color: hexOf(css.color) ?? ctx.ink,
    style: `${rules.filter(Boolean).join(";")};`,
  };
};

/** A field's words, and the link they make, if any. */
const fieldOf = (
  key: string,
  fields: SignatureFields,
  color: string
): { html: string; plain: string } => {
  const k = key.toLowerCase() as keyof SignatureFields;
  const value = fields[k].trim();
  if (!value) {
    return { html: "", plain: "" };
  }
  if (k === "email") {
    return { html: link(`mailto:${value}`, value, color), plain: value };
  }
  if (k === "phone") {
    return { html: link(telHref(value), value, color), plain: value };
  }
  if (k === "website") {
    const shown = shownSite(value);
    return { html: link(hrefOf(value), shown, color), plain: shown };
  }
  return { html: esc(value), plain: value };
};

/** Typed words, an email or web address in them made a link. */
const autoLinked = (text: string, color: string) =>
  text
    .split(AUTO_LINK)
    .map((part: string | undefined, i) => {
      // split() with two groups gives text, email, web, text, …, the group
      // that didn't match undefined.
      if (!part) {
        return "";
      }
      if (i % 3 === 1) {
        return link(`mailto:${part}`, part, color);
      }
      if (i % 3 === 2) {
        return link(hrefOf(part), shownSite(part), color);
      }
      return esc(part);
    })
    .join("");

const runHtml = (run: Run, ctx: Ctx, color: string) => {
  const html: string[] = [];
  const plain: string[] = [];
  let at = 0;
  for (const m of run.text.matchAll(TOKEN)) {
    const before = run.text.slice(at, m.index);
    html.push(run.href ? esc(before) : autoLinked(before, color));
    plain.push(before);
    const field = fieldOf(m[1] ?? "", ctx.fields, color);
    html.push(field.html);
    plain.push(field.plain);
    at = (m.index ?? 0) + m[0].length;
  }
  const rest = run.text.slice(at);
  html.push(run.href ? esc(rest) : autoLinked(rest, color));
  plain.push(rest);
  let out = html.join("");
  if (run.href) {
    out = `<a href="${esc(run.href)}" style="color:${color};text-decoration:none;">${out}</a>`;
  }
  if (run.bold) {
    out = `<b>${out}</b>`;
  }
  if (run.italic) {
    out = `<i>${out}</i>`;
  }
  return { html: out, plain: plain.join("") };
};

const textLeaf = (item: BoardItem, ctx: Ctx): string => {
  const { color, style } = cellStyle(item, ctx);
  const lines = blocksOf(item.body ?? "")
    .map((block) => {
      const runs = block.runs.map((r) => runHtml(r, ctx, color));
      const plain = runs.map((r) => r.plain).join("");
      const hadToken = block.runs.some((r) => HAS_TOKEN.test(r.text));
      // A line whose field was left empty goes, not just its words.
      return hadToken && !plain.trim()
        ? null
        : { html: runs.map((r) => r.html).join(""), plain };
    })
    .filter((line) => line !== null);
  if (lines.length === 0) {
    return "";
  }
  ctx.lines.push(...lines.map((l) => l.plain.trim()).filter(Boolean));
  const nowrap =
    lines.length === 1 && (lines[0]?.plain.length ?? 0) <= 60
      ? "white-space:nowrap;"
      : "";
  return table(
    `<tr><td style="${style}${nowrap}">${lines.map((l) => l.html).join("<br>")}</td></tr>`
  );
};

const imageLeaf = (src: string, box: Box, ctx: Ctx): string => {
  let url = src.startsWith("/") ? `${ctx.origin}${src}` : src;
  if (ctx.logo && src === ctx.logo.source) {
    url = ctx.logo.png;
  } else if (SVG.test(src)) {
    ctx.warnings.add(
      "An SVG picture won't show in Gmail or Outlook. Use a PNG or JPG, or the kit's logo."
    );
  } else if (src.startsWith("data:")) {
    ctx.warnings.add(
      "A picture saved inside the board won't show in most mail apps. Upload it so it has an address."
    );
  }
  const w = px(box.width);
  const h = px(box.height);
  return `<img src="${esc(url)}" width="${w}" height="${h}" alt="" style="display:block;border:0;outline:none;text-decoration:none;width:${w}px;height:${h}px;">`;
};

const ruleLeaf = (box: Box, color: string, thickness: number): string => {
  const across = box.width >= box.height;
  const w = across ? px(box.width) : Math.max(1, px(thickness));
  const h = across ? Math.max(1, px(thickness)) : px(box.height);
  return table(
    `<tr><td height="${h}" style="height:${h}px;font-size:0;line-height:0;background-color:${color};">&nbsp;</td></tr>`,
    w
  );
};

const panelLeaf = (node: Node, ctx: Ctx): string => {
  const d = drawingOf(node.item);
  const fill = hexOf(d?.fill);
  const stroke = hexOf(d?.stroke);
  const { box } = node;
  if (
    node.children.length === 0 &&
    fill &&
    Math.min(box.width, box.height) <= THIN
  ) {
    return ruleLeaf(box, fill, Math.min(box.width, box.height));
  }
  const sides = d?.borderSides ?? ["top", "right", "bottom", "left"];
  const border =
    stroke && d && (d.strokeWidth ?? 0) > 0
      ? sides
          .map(
            (side) =>
              `border-${side}:${Math.max(1, px((d.borderWidths?.[side] ?? d.strokeWidth ?? 1) * ctx.scale))}px solid ${stroke};`
          )
          .join("")
      : "";
  const radius = d?.radius
    ? `border-radius:${px(d.radius * ctx.scale)}px;`
    : "";
  const inner =
    node.children.length > 0
      ? regionHtml(box, node.children, ctx, true)
      : "&nbsp;";
  return table(
    `<tr><td valign="top" height="${px(box.height)}" style="${fill ? `background-color:${fill};` : ""}${border}${node.children.length ? "" : "font-size:0;line-height:0;"}">${inner}</td></tr>`,
    px(box.width),
    radius
  );
};

const leafHtml = (node: Node, ctx: Ctx): string => {
  const { item, box } = node;
  if (rotationOf(item)) {
    ctx.warnings.add(
      "Rotation doesn't carry into email: turned layers are shown upright."
    );
  }
  if (item.kind === "text" || item.kind === "note") {
    return textLeaf(item, ctx);
  }
  const d = drawingOf(item);
  if (d) {
    const picture = fillImageOf(d);
    if (picture) {
      return imageLeaf(picture, box, ctx);
    }
    if (isPanel(item)) {
      return panelLeaf(node, ctx);
    }
    const stroke = hexOf(d.stroke) ?? hexOf(d.fill);
    if (RULE_TOOLS.has(d.tool) && stroke) {
      return ruleLeaf(box, stroke, (d.strokeWidth ?? 1) * ctx.scale);
    }
    ctx.warnings.add(
      "Only rectangles and lines carry into email; other shapes were left out."
    );
    return "";
  }
  const src = currentImageUrl(item);
  return src ? imageLeaf(src, box, ctx) : "";
};

/**
 * Layers inside a box as tables: rows if they split top to bottom, else
 * columns if they split left to right, else the one layer. `fill` keeps the
 * box's full height, for a colored panel.
 */
function regionHtml(
  region: Box,
  nodes: Node[],
  ctx: Ctx,
  fill = false
): string {
  const rows = runsAlong(nodes, "y");
  if (rows.length > 1 || fill) {
    let top = region.y;
    const trs = rows.map((row) => {
      const b = bounds(row);
      const pad = `padding:${px(b.y - top)}px 0 0 ${px(b.x - region.x)}px;`;
      top = b.y + b.height;
      return `<tr><td valign="top" style="${pad}">${groupHtml(b, row, ctx)}</td></tr>`;
    });
    const bottom = fill ? px(region.y + region.height - top) : 0;
    if (bottom > 0) {
      trs.push(
        `<tr><td height="${bottom}" style="height:${bottom}px;font-size:0;line-height:0;">&nbsp;</td></tr>`
      );
    }
    return table(trs.join(""));
  }
  return groupHtml(region, nodes, ctx);
}

function groupHtml(region: Box, nodes: Node[], ctx: Ctx): string {
  if (runsAlong(nodes, "y").length > 1) {
    return regionHtml(region, nodes, ctx);
  }
  const cols = runsAlong(nodes, "x");
  if (cols.length > 1) {
    let left = region.x;
    const tds = cols.flatMap((col) => {
      const b = bounds(col);
      const gap = px(b.x - left);
      left = b.x + b.width;
      const top = px(b.y - region.y);
      return [
        gap > 0 ? spacer(gap) : "",
        `<td valign="top" width="${px(b.width)}" style="${top ? `padding-top:${top}px;` : ""}">${groupHtml(b, col, ctx)}</td>`,
      ];
    });
    return table(`<tr>${tds.join("")}</tr>`);
  }
  if (nodes.length === 1 && nodes[0]) {
    return leafHtml(nodes[0], ctx);
  }
  // Layers on top of one another: email can't stack them, so they go in a
  // column, top first.
  ctx.warnings.add(
    "Overlapping layers can't overlap in email, so they were put one under another."
  );
  const stacked = [...nodes].sort((a, b) => a.box.y - b.box.y);
  return table(
    stacked
      .map((n) => `<tr><td valign="top">${leafHtml(n, ctx)}</td></tr>`)
      .join("")
  );
}

/** The frame's layers, back to front (creativeModel.layersOf), as a signature. */
export const frameSignature = (
  frame: Box,
  layers: BoardItem[],
  options: FrameSignatureOptions
): FrameSignature => {
  const scale = Math.min(1, MAX_SIGNATURE_WIDTH / Math.max(1, frame.width));
  const ctx: Ctx = { ...options, lines: [], scale, warnings: new Set() };
  if (scale < 1) {
    ctx.warnings.add(
      `The frame is ${Math.round(frame.width)} wide, so it was scaled to ${MAX_SIGNATURE_WIDTH} px. Mail apps squash anything wider.`
    );
  }
  const width = px(frame.width * scale);
  const height = px(frame.height * scale);
  const nodes: Node[] = layers.map((item) => ({
    box: {
      height: item.height * scale,
      width: item.width * scale,
      x: (item.x - frame.x) * scale,
      y: (item.y - frame.y) * scale,
    },
    children: [],
    item,
  }));
  // A panel the size of the frame is the signature's own background.
  const whole = nodes.find(
    (n) =>
      isPanel(n.item) && n.box.width * n.box.height >= width * height * 0.95
  );
  const background = whole ? hexOf(drawingOf(whole.item)?.fill) : null;
  const roots = treeOf(nodes.filter((n) => n !== whole));
  const full: Box = { height, width, x: 0, y: 0 };
  const inner =
    roots.length > 0 ? regionHtml(full, roots, ctx, Boolean(background)) : "";
  const html = table(
    `<tr><td valign="top" style="padding:0;${background ? `background-color:${background};` : ""}">${inner}</td></tr>`,
    width,
    `max-width:${MAX_SIGNATURE_WIDTH}px;`
  );
  return {
    height,
    html,
    text: ctx.lines.join("\n"),
    warnings: [...ctx.warnings],
    width,
  };
};
