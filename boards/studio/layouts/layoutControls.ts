import type { Font } from "opentype.js";
import { numOr } from "../generators/cellField";
import type { RenderContext, StudioParam, StudioValues } from "../types";
import { type FontControls, withControls } from "./fontControls";
import { photo } from "./layoutKit";
import { rolesOf } from "./layoutRoles";
import type { LayoutKit } from "./layoutTool";
import type { PictureStyle } from "./pictureStyle";

/**
 * The Layout and Style settings that every layout template has.
 *
 * - Layout: the brand's logo on the post (on or off, its corner, its size),
 *   a size for the headline, the body and the small lines, the line
 *   spacing, the space between the parts, the alignment, the width of the
 *   text column, the size of the photo, and the photo grid.
 * - Style: a Studio picture behind the post, the photo corners and borders.
 *
 * The type settings go on the faces (fontControls.ts), so they change every
 * line of every layout. The photo size and the grid are read by the layouts
 * that have a photo area or a photo grid.
 */

export const LAYOUT_SECTION = {
  blurb:
    "Sizes and spacing for this template: the logo, each line of type, the gaps, the text column and the photos.",
  id: "layout",
  open: true,
  title: "Layout",
};

export const TYPE_SECTION = {
  blurb:
    "The faces, and the exact size and line height of each line of type. 0 keeps the layout's own.",
  id: "type",
  open: true,
  title: "Type",
};

export const COLOR_SECTION = {
  blurb: "The ground, each line of type, the button and the decoration.",
  id: "colors",
  open: true,
  title: "Color",
};

/**
 * Its own open section, near the top: kept at the foot of a folded Style
 * section, the Studio picture behind the page could not be found.
 */
export const BACKGROUND_SECTION = {
  blurb:
    "A Studio picture behind the page: Background Studio, a gradient, a pattern, any image tool, with its settings.",
  id: "background",
  open: true,
  title: "Background",
};

export const STYLE_SECTION = {
  blurb:
    "The corners and border of the photographs (logos are left as they are).",
  id: "style",
  open: false,
  title: "Style",
};

/** The slot a logo has in a frame made from the layout (layoutFrame.ts). */
export const LOGO_SLOT = -1;

const HEX = /^#[\da-f]{6}(?:[\da-f]{2})?$/i;

const percent = (
  key: string,
  label: string,
  min: number,
  max: number,
  step = 5
): StudioParam => ({
  default: 100,
  key,
  label,
  max,
  min,
  section: "layout",
  step,
  type: "range",
});

/** An exact value, 0 for the layout's own. */
const exact = (
  key: string,
  label: string,
  max: number,
  step: number
): StudioParam => ({
  default: 0,
  key,
  label,
  max,
  min: 0,
  section: "layout",
  step,
  type: "range",
});

const logoOn = (v: StudioValues) => Boolean(v.logoShow);

export const HEAD_SIZE: StudioParam[] = [
  exact("headPx", "Headline size (px, 0: the layout's)", 400, 1),
  exact("headLead", "Headline line height (0: the layout's)", 3, 0.01),
];
export const BODY_SIZE: StudioParam[] = [
  exact("bodyPx", "Body size (px, 0: the layout's)", 200, 1),
  exact("bodyLead", "Body line height (0: the layout's)", 3, 0.01),
];
export const SMALL_SIZE: StudioParam[] = [
  exact("smallPx", "Small line and handle size (px, 0: the layout's)", 120, 1),
];

/** Settings put in the Type section, in the order given. */
export const typeParams = (params: StudioParam[]): StudioParam[] =>
  params.map((p) => ({ ...p, section: "type" }));

const CORNERS = [
  { label: "Top left", value: "top-left" },
  { label: "Top center", value: "top-center" },
  { label: "Top right", value: "top-right" },
  { label: "Bottom left", value: "bottom-left" },
  { label: "Bottom center", value: "bottom-center" },
  { label: "Bottom right", value: "bottom-right" },
];

export const LAYOUT_PARAMS: StudioParam[] = [
  {
    default: false,
    key: "logoShow",
    label: "Logo on the post",
    section: "layout",
    type: "checkbox",
  },
  {
    default: "top-right",
    key: "logoCorner",
    label: "Logo position",
    options: CORNERS,
    section: "layout",
    type: "select",
    when: logoOn,
  },
  {
    default: 14,
    key: "logoSize",
    label: "Logo size (% of the short side)",
    max: 60,
    min: 3,
    section: "layout",
    type: "range",
    when: logoOn,
  },
  {
    default: "",
    key: "textAlign",
    label: "Text alignment",
    options: [
      { label: "The layout's", value: "" },
      { label: "Left", value: "left" },
      { label: "Center", value: "center" },
      { label: "Right", value: "right" },
    ],
    section: "layout",
    type: "select",
  },
  {
    default: "",
    key: "textPos",
    label: "Text position",
    options: [
      { label: "The layout's", value: "" },
      { label: "Top", value: "top" },
      { label: "Middle", value: "middle" },
      { label: "Bottom", value: "bottom" },
    ],
    section: "layout",
    type: "select",
  },
  {
    default: 0,
    key: "partGap",
    label: "Space between parts",
    max: 20,
    min: -4,
    section: "layout",
    step: 0.5,
    type: "range",
  },
  percent("textWidth", "Text column width (%)", 30, 100),
  {
    default: 100,
    key: "padding",
    label: "Padding (%)",
    max: 250,
    min: 0,
    section: "layout",
    step: 5,
    type: "range",
  },
  percent("photoSize", "Photo or logo size (%)", 40, 160),
  {
    default: 0,
    key: "gridCols",
    label: "Photo grid columns (0 sets them to fit)",
    max: 8,
    min: 0,
    section: "layout",
    type: "range",
  },
  {
    default: 15,
    key: "picGap",
    label: "Gap between photos",
    max: 60,
    min: 0,
    section: "layout",
    type: "range",
  },
];

export const STYLE_PARAMS: StudioParam[] = [
  {
    key: "cardBg",
    label: "Studio picture",
    section: "background",
    type: "studio",
  },
  {
    default: 100,
    key: "cardBgOpacity",
    label: "Opacity (%)",
    max: 100,
    min: 0,
    section: "background",
    step: 5,
    type: "range",
    when: (v) => Boolean(v.cardBg),
  },
  {
    default: 0,
    key: "picCorners",
    label: "Photo corners (0 keeps the layout's)",
    max: 50,
    min: 0,
    section: "style",
    type: "range",
  },
  {
    default: 0,
    key: "picBorder",
    label: "Photo border",
    max: 40,
    min: 0,
    section: "style",
    type: "range",
  },
  {
    auto: (v, palette, brand) => rolesOf(palette, v, brand).ink,
    default: "",
    key: "picBorderColor",
    label: "Photo border color",
    section: "style",
    type: "color",
    when: (v) => numOr(v.picBorder, 0) > 0,
  },
];

const share = (v: StudioValues, key: string) => numOr(v[key], 100) / 100;

const ALIGNS = new Set(["center", "left", "right"]);

/**
 * The faces after the Layout settings. `u` is the kit's unit, for the space
 * between parts.
 */
/**
 * One type scale for a family of templates (Social Layouts), in the kit's
 * units: every layout sets its body and small lines at these sizes, so
 * changing the layout keeps the type. The Type section's exact sizes win.
 */
export const UNIFORM_TYPE = {
  body: 3.6,
  bodyLead: 1.35,
  small: 3,
} as const;

/** How wide a text column runs on a banner, as a share of its width. */
const WIDE_COLUMN = 0.62;

/** Shared sizes for a family of templates, or none for each layout's own. */
export interface Uniform {
  u: number;
  /** The canvas width, on a banner: the text column is a share of it. */
  wideW?: number;
}

export const controlledFaces = (
  v: StudioValues,
  head: Font | null,
  body: Font | null,
  u: number,
  uniform?: Uniform
): {
  body: Font | null;
  display: Font | null;
  head: Font | null;
  kick: Font | null;
  plain: Font | null;
  small: Font | null;
} => {
  const align = ALIGNS.has(String(v.textAlign))
    ? (v.textAlign as FontControls["align"])
    : undefined;
  const shared: FontControls = {
    align,
    space: numOr(v.partGap, 0) * u,
  };
  // An exact size or line height, or undefined for the layout's own.
  const set = (key: string) => {
    const n = numOr(v[key], 0);
    return n > 0 ? n : undefined;
  };
  // The lines a reader reads take the picked alignment even where the layout
  // centres them; labels in a shape (a button, a badge) keep theirs.
  const read: FontControls = { ...shared, forceAlign: Boolean(align) };
  const one = uniform
    ? {
        maxW: uniform.wideW ? uniform.wideW * WIDE_COLUMN : undefined,
        unit: uniform.u,
      }
    : null;
  return {
    body: withControls(body, {
      ...read,
      ...(one && {
        base: one.unit * UNIFORM_TYPE.body,
        freeLines: true,
        maxW: one.maxW,
      }),
      leading: set("bodyLead") ?? (one ? UNIFORM_TYPE.bodyLead : undefined),
      measure: share(v, "textWidth"),
      px: set("bodyPx"),
    }),
    // Display parts that aren't the headline (a date, a number, a
    // masthead) and labels that aren't the body (a button): their own size.
    display: withControls(head, shared),
    head: withControls(head, {
      ...read,
      // Headlines keep each layout's size: it is what makes a quote card
      // read differently from a cover. The Type section sets one for all.
      ...(one && { maxW: one.maxW }),
      leading: set("headLead"),
      measure: share(v, "textWidth"),
      px: set("headPx"),
    }),
    // The small line set large, in the headline face (a date, a number, a
    // masthead): the Small line size sets it too.
    kick: withControls(head, { ...shared, px: set("smallPx") }),
    plain: withControls(body, shared),
    small: withControls(body, {
      ...read,
      ...(one && { base: one.unit * UNIFORM_TYPE.small }),
      leading: set("bodyLead"),
      px: set("smallPx"),
    }),
  };
};

/** How much bigger or smaller a layout draws its photo area. */
export const photoShare = (v: StudioValues): number =>
  Math.min(1.6, Math.max(0.4, share(v, "photoSize")));

/** The columns the Photo grid setting asks for, or 0 to let them fit. */
export const gridColumns = (v: StudioValues): number =>
  Math.round(Math.max(0, numOr(v.gridCols, 0)));

/** The photographs' dress, from the Style settings (layoutKit.photo). */
export const pictureStyleOf = (k: LayoutKit): PictureStyle => {
  const corners = numOr(k.v.picCorners, 0);
  const color = String(k.v.picBorderColor || "");
  return {
    border: (numOr(k.v.picBorder, 0) * k.u) / 10,
    borderColor: HEX.test(color) ? color : k.c.ink,
    corners: corners > 0 ? corners / 100 : null,
  };
};

type Picture = NonNullable<RenderContext["image"]>;

const sizeOf = (p: Picture): { h: number; w: number } =>
  "naturalWidth" in p
    ? { h: p.naturalHeight || p.height, w: p.naturalWidth || p.width }
    : { h: p.height, w: p.width };

/** How many times wider than tall a picture is; 1 until it has a size. */
export const imageRatio = (picture: Picture): number => {
  const { h, w } = sizeOf(picture);
  return w > 0 && h > 0 ? w / h : 1;
};

/**
 * The brand's logo in the corner the settings ask for, its longest side
 * at the size asked for. Nothing when it is switched off or not loaded yet.
 */
export const logoMark = (k: LayoutKit, logo: Picture | null): string => {
  if (!(logo && k.v.logoShow)) {
    return "";
  }
  const { h: nh, w: nw } = sizeOf(logo);
  if (!(nw && nh)) {
    return "";
  }
  // The kit's unit is a hundredth of the short side (before Type size).
  const longest = (numOr(k.v.logoSize, 14) / 100) * Math.min(k.W, k.H);
  const w = nw >= nh ? longest : (longest * nw) / nh;
  const h = nw >= nh ? (longest * nh) / nw : longest;
  const [row, col] = String(k.v.logoCorner || "top-right").split("-");
  let x = k.m;
  if (col === "center") {
    x = (k.W - w) / 2;
  } else if (col === "right") {
    x = k.W - k.m - w;
  }
  const y = row === "bottom" ? k.H - k.m - h : k.m;
  return photo(logo, { h, w, x, y }, "none", "rect", 0, "contain", LOGO_SLOT);
};
