import type { Font } from "opentype.js";
import { numOr } from "../generators/cellField";
import { fontFor, OUTLINE_FAMILIES } from "../generators/vectorType";
import { svgDoc } from "../rng";
import type {
  ImageTool,
  RenderContext,
  StudioParam,
  StudioValues,
} from "../types";
import { colourParams, type Roles, rect, rolesOf, setText } from "./layoutKit";

/**
 * What a layout tool is made of: the measured canvas and brand a layout draws
 * with (LayoutKit), the settings every layout tool shares, and the tool built
 * from a list of layouts (Social Layouts, Brand Layouts).
 */

export interface LayoutKit {
  body: Font | null;
  c: Roles;
  H: number;
  head: Font | null;
  image: RenderContext["image"];
  /** The margin. */
  m: number;
  /** The whole brand palette, for sheets that show it. */
  palette: string[];
  /** One hundredth of the short side: every size is in these. */
  u: number;
  v: StudioValues;
  W: number;
  /** Landscape enough to set the parts side by side. */
  wide: boolean;
}

/** How much wider than tall a banner's type is measured as, at most. */
const WIDE = 1.8;
/** Wider than this, a layout sets its parts side by side. */
const LANDSCAPE = 1.4;

export const kitOf = (v: StudioValues, ctx: RenderContext): LayoutKit => {
  const { width: W, height: H } = ctx;
  // A banner's short side alone sets its type too small to read at the size
  // it is seen, so a wide canvas counts as up to 1.8 times its height.
  const u = Math.min(W, H * WIDE) / 100;
  const scale = numOr(v.scale, 100) / 100;
  return {
    body: fontFor(String(v.bodyFont || "DM Sans"), 400),
    c: rolesOf(ctx.palette, v),
    H,
    head: fontFor(String(v.headFont || "DM Sans"), Number(v.headWeight) || 800),
    image: ctx.image,
    m: u * 7,
    palette: ctx.palette,
    u: u * scale,
    v,
    W,
    wide: W / H > LANDSCAPE,
  };
};

/** A filled pill with a label in it, its left edge at x. Returns its width. */
export const pill = (
  k: LayoutKit,
  label: string,
  x: number,
  y: number,
  fill: string,
  ink: string
): { svg: string; w: number } => {
  if (!(k.body && label)) {
    return { svg: "", w: 0 };
  }
  const size = k.u * 3.4;
  const textW = k.body.getAdvanceWidth(label, size);
  const h = size * 2.4;
  const w = textW + size * 2.6;
  const text = setText(k.body, label, {
    align: "center",
    fill: ink,
    size,
    w,
    x,
    y: y + (h - size) / 2 - size * 0.12,
  });
  return { svg: rect(x, y, w, h, fill, h / 2) + text.svg, w };
};

/** A layout, and the words it starts with so it reads as itself. */
export interface Layout {
  draw: (k: LayoutKit) => string;
  id: string;
  label: string;
  words: StudioValues;
}

const fontOptions = OUTLINE_FAMILIES.map((f) => ({ label: f, value: f }));

/** The words, type and picture every layout tool has. */
export const copyParams = (
  first: StudioValues,
  pictureLabel = "Photo"
): StudioParam[] => [
  {
    default: String(first.kicker ?? ""),
    key: "kicker",
    label: "Small line (title, date, page; the letter on a letterhead)",
    type: "text",
  },
  {
    default: String(first.headline ?? ""),
    key: "headline",
    label: "Headline",
    multiline: true,
    type: "text",
  },
  {
    default: String(first.body ?? ""),
    key: "body",
    label: "Body (or name, or place)",
    multiline: true,
    type: "text",
  },
  {
    default: String(first.cta ?? ""),
    key: "cta",
    label: "Button",
    type: "text",
  },
  {
    default: "@yourbrand",
    key: "handle",
    label: "Handle or site",
    type: "text",
  },
  { key: "picture", label: pictureLabel, type: "image" },
  {
    default: "DM Sans",
    key: "headFont",
    label: "Headline font",
    options: fontOptions,
    type: "select",
  },
  {
    default: "800",
    key: "headWeight",
    label: "Headline weight",
    options: [
      { label: "Regular", value: "400" },
      { label: "Bold", value: "700" },
      { label: "Extra bold", value: "800" },
      { label: "Black", value: "900" },
    ],
    type: "select",
  },
  {
    default: "DM Sans",
    key: "bodyFont",
    label: "Body font",
    options: fontOptions,
    type: "select",
  },
  {
    default: 100,
    key: "scale",
    label: "Type size (%)",
    max: 140,
    min: 60,
    type: "range",
  },
  ...colourParams,
];

export const layoutsTool = (spec: {
  blurb: string;
  id: string;
  layouts: Layout[];
  name: string;
  pictureLabel?: string;
}): ImageTool => {
  const [first] = spec.layouts;
  const find = (v: StudioValues) =>
    spec.layouts.find((l) => l.id === v.layout) ?? first;
  return {
    blurb: spec.blurb,
    group: "Layouts",
    id: spec.id,
    kind: "image",
    // Each layout as a starting point, with words that suit it.
    looks: spec.layouts.map((l) => ({
      name: l.label,
      values: { cta: "", kicker: "", ...l.words, layout: l.id },
    })),
    name: spec.name,
    params: [
      {
        default: first?.id ?? "",
        key: "layout",
        label: "Layout",
        options: spec.layouts.map((l) => ({ label: l.label, value: l.id })),
        type: "select",
      },
      ...copyParams(first?.words ?? {}, spec.pictureLabel),
    ],
    render: (v, ctx) => {
      const k = kitOf(v, ctx);
      const body = find(v)?.draw(k) ?? "";
      return svgDoc(
        ctx.width,
        ctx.height,
        rect(0, 0, ctx.width, ctx.height, k.c.ground) + body
      );
    },
    vector: true,
  };
};
