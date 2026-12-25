import type { Font } from "opentype.js";
import { faceOf } from "./tape";

/**
 * Settings carried on a face rather than passed to every setText call.
 *
 * The layouts set each line their own way: a wide small capital line, a
 * tight headline. The Studio's Layout settings change all of those lines at
 * the same time, so the change goes on the face. setText then reads it from
 * the face (layoutKit.ts).
 */

export interface FontControls {
  /** Puts every line that has no other alignment to one side. */
  align?: "center" | "left" | "right";
  /**
   * The size every line in this face starts at, in place of the size the
   * layout asks for. It is still fitted to the room, so a long line comes
   * down. One template family, one type scale.
   */
  base?: number;
  /** The alignment wins over the layout's own (a centred card's lines too). */
  forceAlign?: boolean;
  /**
   * Text that may run to the room it has: a layout's cap on its lines
   * (two, three, four) is dropped where it has a height to fit in, so the
   * same words show in full on every layout.
   */
  freeLines?: boolean;
  /** Multiplies the line spacing. */
  lead?: number;
  /** The line height exactly, as a multiple of the size. */
  leading?: number;
  /** The widest a line may run, whatever width the layout gives it. */
  maxW?: number;
  /** Multiplies the width of the text column. */
  measure?: number;
  /** The type size exactly, in pixels: set at that size, not fitted. */
  px?: number;
  /** Multiplies the type size. */
  size?: number;
  /** Space added under each block, in pixels. A negative value takes space away. */
  space?: number;
  /** Letter spacing added to each line, in em. */
  track?: number;
}

const CONTROLS = Symbol("font controls");
type Controlled = Font & { [CONTROLS]?: FontControls };

export const controlsOf = (font: Font): FontControls =>
  (font as Controlled)[CONTROLS] ?? {};

/** The face with these settings on top of the settings it already has. */
export const withControls = (
  font: Font | null,
  more: FontControls
): Font | null => {
  if (!font) {
    return font;
  }
  const own = Object.assign(Object.create(font) as Font, {
    [CONTROLS]: { ...controlsOf(font), ...more },
  }) as Font;
  // The face it stands for goes with it: a frame made from the layout sets
  // its text layers in that face and weight (tape.ts, layoutFrame.ts).
  const face = faceOf.get(font);
  if (face) {
    faceOf.set(own, face);
  }
  return own;
};

/** The face, set with `em` more letter spacing than each layout asks for. */
export const withTrack = (font: Font | null, em: number): Font | null =>
  font && em ? withControls(font, { track: em }) : font;

/**
 * How much bigger than a layout's own size the shared size may set a line.
 * A layout that sized a line to fit a row (a numbered list) is not pushed
 * far past it.
 */
const BASE_GROWTH = 1.2;

const startSize = (base: number | undefined, own: number): number =>
  base === undefined ? own : Math.min(base, own * BASE_GROWTH);

/**
 * A text box after the Layout settings: the type size, the line spacing,
 * the column width and the alignment. The column gets narrower toward
 * where the lines are aligned.
 */
export const controlledStyle = <
  S extends {
    align?: "center" | "left" | "right";
    lead?: number;
    maxH?: number;
    maxLines?: number;
    size: number;
    w: number;
    x: number;
  },
>(
  font: Font,
  style: S
): S & { exact: boolean } => {
  const c = controlsOf(font);
  // An alignment the layout asked for (a centred button label, a handle
  // set to the right) stays. Only lines that are left by default move.
  const align =
    c.align && (c.forceAlign || (style.align ?? "left") === "left")
      ? c.align
      : style.align;
  const w = Math.min(style.w, c.maxW ?? style.w) * (c.measure ?? 1);
  let { x } = style;
  if (align === "center") {
    x += (style.w - w) / 2;
  } else if (align === "right") {
    x += style.w - w;
  }
  return {
    ...style,
    align,
    exact: c.px !== undefined,
    lead: c.leading ?? (style.lead ?? 1.15) * (c.lead ?? 1),
    maxLines:
      c.freeLines && style.maxH !== undefined && (style.maxLines ?? 0) > 1
        ? undefined
        : style.maxLines,
    size: c.px ?? startSize(c.base, style.size) * (c.size ?? 1),
    w,
    x,
  };
};

/** The space a block takes up, with the extra space under it. */
export const spacedHeight = (font: Font, h: number): number =>
  h > 0 ? Math.max(0, h + (controlsOf(font).space ?? 0)) : h;
