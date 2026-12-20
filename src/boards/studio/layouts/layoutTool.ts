import type { Font } from "opentype.js";
import { numOr } from "../generators/cellField";
import { outlineFontFor, outlineFontReady } from "../generators/vectorType";
import { svgDoc } from "../rng";
import type {
  ImageTool,
  RenderContext,
  StudioParam,
  StudioValues,
} from "../types";
import type { BrandCopy } from "./brandCopy";
import { contrast } from "./colorMath";
import {
  DECOR_OPTIONS,
  DECOR_PARAMS,
  DECOR_SECTION,
  decorLayer,
} from "./decor";
import { withTrack } from "./fontControls";
import { buttonFor } from "./layoutButton";
import {
  BACKGROUND_SECTION,
  BODY_SIZE,
  COLOR_SECTION,
  controlledFaces,
  gridColumns,
  HEAD_SIZE,
  LAYOUT_PARAMS,
  LAYOUT_SECTION,
  logoMark,
  photoShare,
  pictureStyleOf,
  SMALL_SIZE,
  STYLE_PARAMS,
  STYLE_SECTION,
  TYPE_SECTION,
  typeParams,
} from "./layoutControls";
import { colorParams, rect, setText } from "./layoutKit";
import { briefOf, looksOf } from "./layoutLooks";
import { freshLayout, onlyLayoutPicked } from "./layoutReset";
import { type Roles, rolesOf } from "./layoutRoles";
import { keepLayoutWords } from "./layoutWords";
import { photoPlaceParam, withLoosePhotos } from "./photoBehind";
import { withPictureStyle } from "./pictureStyle";
import { studioBackground } from "./studioBackground";
import { faceOf, quietly, raw } from "./tape";

/**
 * What a layout tool is made of: the measured canvas and brand a layout draws
 * with (LayoutKit), the settings every layout tool shares, and the tool built
 * from a list of layouts (Social Layouts, Brand Layouts).
 *
 * Words come from three places, first found wins: what was typed; the
 * brand's own words for that line (brandCopy.ts); the layout's sample. An
 * empty field shows, greyed, what it stands for. A field holding only a
 * space hides that line.
 */

export interface LayoutKit {
  body: Font | null;
  brand: BrandCopy | null;
  c: Roles;
  /** The headline face for parts that aren't the headline: a date, a number. */
  display: Font | null;
  /** Photo grid columns from the Layout section, or 0 to let them fit. */
  gridCols: number;
  H: number;
  head: Font | null;
  /** Headlines in capitals (the brand's type scale, or the setting). */
  headUpper: boolean;
  image: RenderContext["image"];
  /** The small line set in the headline face: a date, a number, a masthead. */
  kick: Font | null;
  /** The margin. */
  m: number;
  /** The whole brand palette, for sheets that show it. */
  palette: string[];
  /**
   * Every picture there is, the main one first, then the "photos" setting's,
   * each with its slot (layoutKit.photo): where its address is found.
   */
  photos: { picture: NonNullable<RenderContext["image"]>; slot: number }[];
  /** How much bigger or smaller the photo area is (Layout section). */
  picShare: number;
  /** The body face for labels that aren't the body: a button. */
  plain: Font | null;
  /** Another Studio tool drawn as SVG (RenderContext.renderTool). */
  renderTool: RenderContext["renderTool"];
  /** The body face at the small-line size: kickers and handles. */
  small: Font | null;
  /** One hundredth of the short side: every size is in these. */
  u: number;
  /** The settings, with each line of copy resolved to the words it shows. */
  v: StudioValues;
  W: number;
  /** Landscape enough to set the parts side by side. */
  wide: boolean;
}

export const FIELDS = ["kicker", "headline", "body", "cta", "handle"] as const;
export type Field = (typeof FIELDS)[number];
type Words = Partial<Record<Field, string | null | undefined>>;

/** A layout, the words it starts with, and the brand's words it prefers. */
export interface Layout {
  /** The brand's words for its lines, where they suit this layout. */
  brand?: (b: BrandCopy) => Words;
  draw: (k: LayoutKit) => string;
  /** Its photo fills the whole post, so the photo size has nothing to change. */
  fullBleed?: boolean;
  id: string;
  label: string;
  /** The picture it starts with: the brand's logo or its photograph. */
  picture?: "logo" | "photo";
  /** It draws the picture itself though it starts without one (an avatar). */
  usesPicture?: boolean;
  words: StudioValues;
}

/** The brand's words for each line, wherever a layout doesn't say otherwise. */
const brandWords = (b: BrandCopy): Words => ({
  body: b.sentences[0],
  cta: b.cta,
  handle: b.site,
  headline: b.headline,
  kicker: b.name,
});

/** One line's words, and whether they came from what was typed. */
export const wordFor = (
  layout: Layout | undefined,
  field: Field,
  typed: unknown,
  brand: BrandCopy | null,
  /** With a brand: a line the brand has no words for is left empty. */
  brandOnly = false
): string => {
  if (typeof typed === "string" && typed !== "") {
    return typed.trim();
  }
  // A button only on a layout made with one: the brand's own call to
  // action, or the layout's where it is generic (RSVP, Swipe), or Learn more.
  if (field === "cta") {
    return buttonFor(layout, brand);
  }
  // A layout's own mapping wins, null included: null means "this layout's
  // sample, not the brand's generic line" (an event's date, a review).
  const own = brand ? layout?.brand?.(brand) : undefined;
  let fromBrand: string | null | undefined = null;
  if (brand) {
    fromBrand = own && field in own ? own[field] : brandWords(brand)[field];
  }
  // A brand's post never shows another business's sample words: the line
  // stays empty for its own words (typed, or written for the brand).
  if (brand && brandOnly && (fromBrand === null || fromBrand === undefined)) {
    return "";
  }
  const sample =
    layout?.words[field] ?? (field === "handle" ? "@yourbrand" : "");
  return String(fromBrand ?? sample).trim();
};

/** How much wider than tall a banner's type is measured as, at most. */
const WIDE = 1.8;
/** Wider than this, a layout sets its parts side by side. */
const LANDSCAPE = 1.4;
/** The most pictures the "photos" setting holds, beside the main one. */
export const MAX_PHOTOS = 8;
export const DEFAULT_FACE = "DM Sans";
const DEFAULT_WEIGHT = 800;
/** The body's weight: regular, unless another is picked. */
const bodyWeightOf = (v: StudioValues): number => Number(v.bodyWeight) || 400;

/**
 * Waits for a layout's faces, for a drawing that has to have its words (a
 * frame made from it): until a face loads, its text isn't drawn at all.
 */
export const layoutFontsReady = async (
  v: StudioValues,
  brand: BrandCopy | null
): Promise<void> => {
  const weight = Number(v.headWeight) || brand?.headWeight || DEFAULT_WEIGHT;
  const faces: [string, number][] = [
    [String(v.headFont || brand?.headFont || DEFAULT_FACE), weight],
    [String(v.bodyFont || brand?.bodyFont || DEFAULT_FACE), bodyWeightOf(v)],
  ];
  await Promise.all(
    faces.map(async ([family, w]) => {
      // A face that can't be outlined draws in the stand-in: wait for that.
      if (!(await outlineFontReady(family, w))) {
        await outlineFontReady(DEFAULT_FACE, w);
      }
    })
  );
};

/** A face for drawing, remembered as the face it stands for (tape.ts). */
export const faced = (family: string, weight: number): Font | null => {
  const font = outlineFontFor(family, weight);
  if (!font) {
    return null;
  }
  // A face of its own for each role: when the headline and the body both
  // stand in with the same loaded outline, each still says what it stands
  // for, rather than the last one set speaking for both.
  const own = Object.create(font) as Font;
  faceOf.set(own, { family, weight });
  return own;
};

export const kitOf = (
  v: StudioValues,
  ctx: RenderContext,
  layout?: Layout,
  brandOnly = false,
  /** One type scale and text column for the whole family of layouts. */
  uniform = false
): LayoutKit => {
  const { width: W, height: H } = ctx;
  const brand = ctx.brand ?? null;
  // A banner's short side alone sets its type too small to read at the size
  // it is seen, so a wide canvas counts as up to 1.8 times its height.
  const u = Math.min(W, H * WIDE) / 100;
  const scale = numOr(v.scale, 100) / 100;
  const words: Record<string, string> = Object.fromEntries(
    FIELDS.map((f) => [f, wordFor(layout, f, v[f], brand, brandOnly)])
  );
  const headUpper = v.headCase
    ? v.headCase === "upper"
    : Boolean(brand?.headUpper);
  if (headUpper) {
    words.headline = words.headline.toUpperCase();
  }
  const weight = Number(v.headWeight) || brand?.headWeight || DEFAULT_WEIGHT;
  // The faces after the Layout section: sizes, spacing, alignment.
  const faces = controlledFaces(
    v,
    withTrack(
      faced(String(v.headFont || brand?.headFont || DEFAULT_FACE), weight),
      numOr(v.headTrack, 0) / 1000
    ),
    withTrack(
      faced(
        String(v.bodyFont || brand?.bodyFont || DEFAULT_FACE),
        bodyWeightOf(v)
      ),
      numOr(v.bodyTrack, 0) / 1000
    ),
    u * scale,
    uniform
      ? { u: u * scale, wideW: W / H > LANDSCAPE ? W : undefined }
      : undefined
  );
  return {
    body: faces.body,
    brand,
    c: rolesOf(ctx.palette, v, brand),
    display: faces.display,
    gridCols: gridColumns(v),
    H,
    head: faces.head,
    headUpper,
    image: ctx.image,
    kick: faces.kick,
    // The margin, as the Style section's padding says.
    m: (u * 7 * numOr(v.padding, 100)) / 100,
    palette: ctx.palette,
    photos: [ctx.image, ...(ctx.images ?? [])].flatMap((picture, slot) =>
      picture ? [{ picture, slot }] : []
    ),
    picShare: photoShare(v),
    plain: faces.plain,
    renderTool: ctx.renderTool,
    small: faces.small,
    u: u * scale,
    v: { ...v, ...words },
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
  // A button in a color of its own, when one is picked; its label in
  // whichever reads on it, so no accent leaves it unreadable.
  const back = k.c.button ?? fill;
  const front =
    k.c.buttonInk ??
    [ink, k.c.ink, "#ffffff", "#0b0b0b"].reduce((a, b) =>
      contrast(b, back) > contrast(a, back) ? b : a
    );
  const size = k.u * 3.4;
  const textW = k.body.getAdvanceWidth(label, size);
  const h = size * 2.4;
  const w = textW + size * 2.6;
  const text = setText(k.plain, label, {
    align: "center",
    fill: front,
    size,
    w,
    x,
    y: y + (h - size) / 2 - size * 0.12,
  });
  return { svg: rect(x, y, w, h, back, h / 2) + text.svg, w };
};

const HINT = "Empty: the brand's words. A space: hidden.";

/** The words, type and picture every layout tool has. */
/**
 * Letter spacing added to every line the layout sets in that face, in
 * thousandths of an em (Flow Text's unit): 0 keeps the layout's own.
 */
const tracking = (key: string, label: string): StudioParam => ({
  default: 0,
  key,
  label,
  max: 400,
  min: -100,
  step: 5,
  type: "range",
});

export const copyParams = (
  find: (v: StudioValues) => Layout | undefined,
  pictureLabel = "Photo"
): StudioParam[] => {
  const text = (key: Field, label: string, long = false): StudioParam => ({
    default: "",
    key,
    label: `${label}`,
    maxLength: long ? 280 : 60,
    multiline: long,
    placeholder: (v, brand) => wordFor(find(v), key, "", brand) || HINT,
    type: "text",
  });
  return [
    text(
      "kicker",
      "Small line (title, date, page; a letterhead's letter)",
      true
    ),
    text("headline", "Headline", true),
    text("body", "Body (or name, or place)", true),
    {
      default: "",
      key: "cta",
      label: "Button (only if typed)",
      maxLength: 60,
      placeholder: () =>
        "Empty: no button. It is drawn in the picture, not a link.",
      type: "text",
    },
    text("handle", "Handle or site"),
    { key: "picture", label: pictureLabel, type: "image" },
    { key: "photos", label: "More photos", max: MAX_PHOTOS, type: "photos" },
    ...typeParams([
      {
        brandRole: "head",
        default: "",
        key: "headFont",
        label: "Headline font",
        type: "font",
      },
      {
        default: "",
        key: "headWeight",
        label: "Headline weight",
        options: [
          { label: "The brand's", value: "" },
          { label: "Light", value: "300" },
          { label: "Regular", value: "400" },
          { label: "Medium", value: "500" },
          { label: "Bold", value: "700" },
          { label: "Extra bold", value: "800" },
          { label: "Black", value: "900" },
        ],
        type: "select",
      },
      {
        default: "",
        key: "headCase",
        label: "Headline case",
        options: [
          { label: "The brand's", value: "" },
          { label: "As typed", value: "none" },
          { label: "Capitals", value: "upper" },
        ],
        type: "select",
      },
      ...HEAD_SIZE,
      tracking("headTrack", "Headline letter spacing"),
      {
        brandRole: "body",
        default: "",
        key: "bodyFont",
        label: "Body font",
        type: "font",
      },
      {
        default: "",
        key: "bodyWeight",
        label: "Body weight",
        options: [
          { label: "Regular", value: "" },
          { label: "Light", value: "300" },
          { label: "Medium", value: "500" },
          { label: "Bold", value: "700" },
        ],
        type: "select",
      },
      ...BODY_SIZE,
      tracking("bodyTrack", "Body letter spacing"),
      ...SMALL_SIZE,
      {
        default: 100,
        key: "scale",
        label: "Type size (%)",
        max: 140,
        min: 60,
        type: "range",
      },
    ]),
    {
      default: "none",
      key: "decor",
      label: "Decoration",
      options: DECOR_OPTIONS,
      section: "decor",
      type: "select",
    },
    ...DECOR_PARAMS,
    ...colorParams.map((p) => ({ ...p, section: "colors" })),
    ...LAYOUT_PARAMS,
    ...STYLE_PARAMS,
  ];
};

export const layoutsTool = (spec: {
  blurb: string;
  /**
   * With a brand chosen, lines the brand has no words for are left empty
   * rather than showing the layout's sample (another business's words).
   */
  brandOnly?: boolean;
  /** Settings for some of the layouts only (each with its own `when`). */
  extraParams?: StudioParam[];
  /**
   * Photos picked for a layout with no place for one get a panel beside the
   * words, or fill the ground behind them (photoBehind.ts).
   */
  photoBehind?: boolean;
  id: string;
  layouts: Layout[];
  name: string;
  pictureLabel?: string;
  sections?: ImageTool["sections"];
  /**
   * Every layout sets its body and small lines at one size, in one text
   * column (layoutControls.UNIFORM_TYPE), so changing the layout keeps the
   * type the same.
   */
  uniformType?: boolean;
}): ImageTool => {
  const [first] = spec.layouts;
  const find = (v: StudioValues) =>
    spec.layouts.find((l) => l.id === v.layout) ?? first;
  const params: StudioParam[] = [
    {
      default: first?.id ?? "",
      key: "layout",
      label: "Layout",
      options: spec.layouts.map((l) => ({ label: l.label, value: l.id })),
      type: "select",
    },
    ...copyParams(find, spec.pictureLabel).map((p) =>
      p.key === "photoSize"
        ? { ...p, when: (v: StudioValues) => !find(v)?.fullBleed }
        : p
    ),
    ...(spec.photoBehind ? [photoPlaceParam(find)] : []),
    ...(spec.extraParams ?? []),
  ];
  return {
    // A layout picked starts fresh (layoutReset.ts); anything else that
    // changes the layout (a preset) carries the words across.
    adjust: (before, after, brand) =>
      onlyLayoutPicked(before, after)
        ? freshLayout(params, after)
        : keepLayoutWords(before, after, (v) =>
            Object.fromEntries(
              FIELDS.map((f) => [
                f,
                wordFor(find(v), f, v[f], brand ?? null, spec.brandOnly),
              ])
            )
          ),
    blurb: spec.blurb,
    brandImage: (v, brand) => {
      const want = find(v)?.picture;
      if (!(brand && want)) {
        return null;
      }
      if (want === "photo") {
        return brand.photoUrl;
      }
      return v.theme === "dark" && brand.logoOnDark
        ? brand.logoOnDark
        : brand.logoUrl;
    },
    group: "Layouts",
    id: spec.id,
    kind: "image",
    looks: looksOf(spec.layouts),
    name: spec.name,
    params,
    render: (v, ctx) => {
      const layout = find(v);
      const k = kitOf(v, ctx, layout, spec.brandOnly, spec.uniformType);
      const draw = (kit: LayoutKit) => layout?.draw(kit) ?? "";
      // Decorations go to a frame as one piece of SVG, not as many shapes.
      const behind = raw(
        quietly(() =>
          decorLayer(v, {
            accent: k.c.decor ?? k.c.accent,
            ground: k.c.ground,
            H: ctx.height,
            ink: k.c.ink,
            m: k.m,
            u: k.u,
            W: ctx.width,
          })
        )
      );
      return svgDoc(
        ctx.width,
        ctx.height,
        rect(0, 0, ctx.width, ctx.height, k.c.ground) +
          // A card's back paints its own ground, then this picture over it.
          (v.layout === "business-card-back"
            ? ""
            : studioBackground(
                k,
                { h: ctx.height, w: ctx.width, x: 0, y: 0 },
                "cardBg",
                "cardBgOpacity"
              )) +
          behind +
          withPictureStyle(pictureStyleOf(k), () =>
            spec.photoBehind
              ? withLoosePhotos(
                  k,
                  layout,
                  (w, h) =>
                    kitOf(
                      v,
                      { ...ctx, height: h, width: w },
                      layout,
                      spec.brandOnly,
                      spec.uniformType
                    ),
                  draw
                )
              : draw(k)
          ) +
          logoMark(k, ctx.logo ?? null)
      );
    },
    sections: [
      TYPE_SECTION,
      COLOR_SECTION,
      BACKGROUND_SECTION,
      LAYOUT_SECTION,
      ...(spec.sections ?? []),
      DECOR_SECTION,
      STYLE_SECTION,
    ],
    shownWords: (v, brand) =>
      Object.fromEntries(
        FIELDS.map((f) => [f, wordFor(find(v), f, v[f], brand, spec.brandOnly)])
      ),
    vector: true,
    writeBrief: (v) => briefOf(find(v)),
  };
};
