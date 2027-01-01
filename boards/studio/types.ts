import type { BrandCopy } from "./layouts/brandCopy";

/**
 * The Studio: small generators for backgrounds, patterns, shapes and
 * color, each a pure function of its settings and the brand's palette.
 *
 * An image tool is a schema of settings plus `render`, which returns an SVG
 * string for the size asked. The panel draws the controls from the schema,
 * previews the SVG, and turns it into a PNG or SVG file for the board.
 */

export type StudioParam = (
  | {
      default: number;
      key: string;
      label: string;
      max: number;
      min: number;
      step?: number;
      type: "range";
    }
  | {
      default: string;
      key: string;
      label: string;
      options: { label: string; value: string }[];
      type: "select";
    }
  | {
      /**
       * With it, the setting may be empty ("Auto"): this is the color then
       * drawn, shown in the well, with a button to go back to it.
       */
      auto?: (
        values: StudioValues,
        palette: string[],
        /** The board's brand: its named colors win over guessed ones. */
        brand?: {
          accent?: string | null;
          background?: string | null;
          ink?: string | null;
        } | null
      ) => string;
      default: string;
      key: string;
      label: string;
      type: "color";
    }
  | { default: boolean; key: string; label: string; type: "checkbox" }
  | { key: string; label: string; type: "seed" }
  | {
      default: string;
      key: string;
      label: string;
      /** The longest it may be; 24 for a field, 200 for a box, without it. */
      maxLength?: number;
      /** More than one line (a text box rather than a field). */
      multiline?: boolean;
      /** What an empty field stands for, shown greyed in it (the brand's words). */
      placeholder?: (values: StudioValues, brand: BrandCopy | null) => string;
      type: "text";
    }
  /**
   * A color for each letter of a text setting (`of`): a comma list in step
   * with the text, empty where a letter keeps the tool's own colors.
   */
  | { key: string; label: string; of: string; type: "letters" }
  | { key: string; label: string; type: "image" }
  /**
   * More pictures beside the main one, picked from the board or a
   * collection. Stored comma-joined, each at an address that lasts.
   */
  | { key: string; label: string; max: number; type: "photos" }
  /**
   * A picture from another Studio tool, as JSON `{ tool, values }`
   * (layouts/studioBackground.ts): a background for a card, say.
   */
  | { key: string; label: string; type: "studio" }
  /**
   * An SVG, kept as its code: picked from the board, the brand kit or a
   * file (SvgCodeField.tsx). Empty is none.
   */
  | { key: string; label: string; type: "svg" }
  /**
   * A typeface from the site's picker (BoardFontPicker): a brand face, any
   * Google Fonts or Fontshare family, stored as a font ref (config/fontRef).
   */
  | {
      /** Empty means the brand's face for this role, shown in the picker. */
      brandRole?: "body" | "head";
      default: string;
      key: string;
      label: string;
      type: "font";
    }
  /**
   * The colors a tool draws with, picked one by one. Stored comma-joined;
   * empty means the brand's first `count`. Replaces the palette the tool sees.
   */
  | {
      count: number;
      key: string;
      label: string;
      max: number;
      /**
       * Colors a layout shows (a brand board's swatches), not the colors it
       * draws with: the tool's palette stays the brand's.
       */
      shown?: boolean;
      type: "colors";
    }
  /**
   * Recoloring: the picture's main colors (the tool's `sources`), each with
   * a color to swap it for. Stored comma-joined by position; empty keeps it.
   */
  | { key: string; label: string; type: "remap" }
  /**
   * Tiles colored one by one on the preview (paintedTiles.ts). Drawn by the
   * tool view, under the preview, since painting happens on the picture.
   */
  | { key: string; label: string; type: "tiles" }
  /**
   * A mesh gradient's points (generators/meshPoints.ts): listed here to add,
   * color and size, and dragged on the preview to place.
   */
  | { key: string; label: string; type: "meshPoints" }
  /**
   * A tool's instances as tabs (InstanceTabs.tsx): pick one to edit it, add,
   * duplicate or remove one. Changes go to `key` as "select:2", "add"...
   */
  | { key: string; label: string; max: number; type: "instances" }
) & {
  /**
   * The folding section it is listed in (ImageTool.sections, by id); above
   * every section, without it.
   */
  section?: string;
  /** Shown only when this is true of the settings; always, without it. */
  when?: (values: StudioValues) => boolean;
  /**
   * Settings this one empties when it is given a value (setValue.ts): two
   * ways to pick the same thing, where the newer pick must be the one drawn.
   */
  clears?: string[];
};

/**
 * A folding section of a tool's settings, as Pryzm lays its panel out: a
 * title, a line on what it does, and an Enable switch (a checkbox setting,
 * by key) that the rest of the section waits on.
 */
export interface StudioSection {
  blurb?: string;
  /** The checkbox setting that turns the section on; always on without it. */
  enable?: string;
  id: string;
  /** Open when the panel first shows it. */
  open?: boolean;
  title: string;
}

/** A ready-made starting point (ImageTool.looks). */
export interface StudioLook {
  /** Shown as picture tiles under this heading; in the list, without it. */
  group?: string;
  name: string;
  values: StudioValues;
}

export type StudioValues = Record<string, boolean | number | string | null>;

/**
 * How a Studio picture was made, kept on the layer it became, so it can be
 * opened in the Studio again and changed rather than made over from scratch.
 */
export interface StudioRecipe {
  /** The picture it was made from (Mosaic), at an address that lasts. */
  image: string | null;
  size: { h: number; w: number };
  tool: string;
  values: StudioValues;
}

const COLOUR = /colour/gi;
/** A short token (a setting's name, an option's id), not a sentence. */
const TOKEN = /^[\w-]{1,40}$/;
const toColor = (s: string) =>
  s.replace(COLOUR, (w) => {
    if (w === w.toUpperCase()) {
      return "COLOR";
    }
    return w[0] === "C" ? "Color" : "color";
  });

/**
 * Settings saved before "colour" was spelled "color" everywhere (on a placed
 * picture, in this browser, in a preset): their names and option ids read
 * under the new spelling, so nothing saved loses its colors.
 */
export const withColorKeys = (values: StudioValues): StudioValues =>
  Object.fromEntries(
    Object.entries(values).map(([key, value]) => [
      toColor(key),
      typeof value === "string" && TOKEN.test(value) ? toColor(value) : value,
    ])
  );

/** The recipe on a layer, if it came from the Studio. */
export const recipeOf = (config: unknown): StudioRecipe | null => {
  const studio = (config as { studio?: unknown } | null)?.studio as
    | Partial<StudioRecipe>
    | undefined;
  return studio &&
    typeof studio.tool === "string" &&
    studio.values &&
    studio.size
    ? {
        image: typeof studio.image === "string" ? studio.image : null,
        size: studio.size,
        tool: studio.tool,
        values: withColorKeys(studio.values),
      }
    : null;
};

export interface RenderContext {
  /** The board's chosen brand, for tools that set its words and type. */
  brand?: BrandCopy | null;
  height: number;
  /** For tools that read a picture (Mosaic): the image, already decoded. */
  image: HTMLImageElement | ImageBitmap | null;
  /**
   * The "photos" setting's pictures, decoded, in its order: null where one
   * is still loading or couldn't, so each keeps its place (layouts).
   */
  images?: (HTMLImageElement | ImageBitmap | null)[];
  /** The brand's logo, decoded, for layouts that show it (Layout section). */
  logo?: HTMLImageElement | ImageBitmap | null;
  /** Where that logo lives, for the frame made from the layout. */
  logoUrl?: string | null;
  /** The active brand's colors, or a neutral default set. */
  palette: string[];
  /**
   * Another image tool drawn at this size, as SVG, for a layout that puts
   * a Studio picture under itself. Only where the Studio is to hand.
   */
  renderTool?: (
    tool: string,
    values: StudioValues,
    size: { h: number; w: number }
  ) => string | null;
  width: number;
}

export interface ImageTool {
  /**
   * The settings after a change, given the ones before it: a layout tool
   * carries the words it shows into the next layout.
   */
  adjust?: (
    before: StudioValues,
    after: StudioValues,
    brand?: BrandCopy | null
  ) => StudioValues;
  blurb: string;
  /** The picture a tool starts with when none is chosen: the brand's own. */
  brandImage?: (values: StudioValues, brand: BrandCopy | null) => string | null;
  /** Plain-text CSS for the result, for tools where that is meaningful. */
  css?: (values: StudioValues, ctx: RenderContext) => string | null;
  /**
   * The same picture drawn straight onto a canvas, filling it whatever its
   * pixel size (the preview's on-screen size, not the full size), for a live preview without building and decoding an SVG on
   * every change. Optional; tools without it preview their SVG.
   */
  draw?: (
    g: CanvasRenderingContext2D,
    values: StudioValues,
    ctx: RenderContext
  ) => void;
  /**
   * Settings edited a part at a time (Shapes' instances): `view` is what the
   * controls show, `write` puts a control's change where it belongs.
   */
  edit?: {
    view: (values: StudioValues) => StudioValues;
    write: (
      values: StudioValues,
      key: string,
      value: boolean | number | string
    ) => StudioValues;
  };
  /** Listed under its own heading in the Studio; "Images" without one. */
  group?: "Covers" | "Layouts";
  id: string;
  kind: "image";
  /**
   * Ready-made starting points, listed with the saved settings: each is the
   * tool's defaults with these values on top, so it looks the same each time.
   */
  looks?: StudioLook[];
  name: string;
  params: StudioParam[];
  /** An SVG document for the size asked. Deterministic for a given seed. */
  render: (values: StudioValues, ctx: RenderContext) => string;
  /** Folding sections the settings are grouped in (StudioParam.section). */
  sections?: StudioSection[];
  /**
   * The words each line shows for these settings and brand (typed, or the
   * brand's): with nothing to show, the words are written for the brand.
   * Layout tools only.
   */
  shownWords?: (
    values: StudioValues,
    brand: BrandCopy | null
  ) => Partial<Record<string, string>>;
  /** The colors a "remap" setting lists, for these settings. */
  sources?: (values: StudioValues, ctx: RenderContext) => string[];
  /**
   * Added to a frame or the board as the SVG itself, so it stays vector and
   * prints sharp; others go in as a PNG (blur filters and the like render
   * unevenly from an SVG file).
   */
  vector?: boolean;
  /**
   * What this piece is, for the copy writer ("Write for my brand"): which
   * lines it has and how long each should be. Layout tools only.
   */
  writeBrief?: (values: StudioValues) => string;
}
