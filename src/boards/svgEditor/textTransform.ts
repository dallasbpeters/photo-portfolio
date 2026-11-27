import paper from "paper";
import type { SvgEditorEngine } from "./engine";

/**
 * Turning and slanting live text to an exact angle, so a label can sit on a
 * tilted surface (a file tab, a box side) and still be text that can be
 * retyped, not an outline.
 *
 * Text keeps its transform as a matrix rather than baking it into its shape,
 * and that matrix goes into the SVG as the text's `transform`. It is read
 * here as rotation, slant and scale, in this order:
 *
 *     matrix = rotate(rotation) · slant(skew) · scale(sx, sy)
 *
 * where the slant leans the letters sideways (a positive skew leans their
 * tops to the right, as italic does). Setting one of them keeps the others
 * and keeps the text's centre where it was. Rotation and one slant, with
 * the size, reach every parallel tilt there is.
 */

export interface TextTransform {
  /** Degrees, clockwise on screen. */
  rotation: number;
  /** Degrees the letters lean, positive to the right. */
  skew: number;
}

const DEG = Math.PI / 180;
/** The steepest slant allowed: past this the letters fold flat. */
export const MAX_SKEW = 75;

// "+ 0" turns -0 into 0, so a level text reads 0.
const round = (n: number) => Math.round(n * 100) / 100 + 0;

const parts = (m: paper.Matrix) => {
  const { a, b, c, d } = m;
  const angle = Math.atan2(b, a);
  const sx = Math.hypot(a, b);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  // The second column, turned back by the rotation: (tan(skew)·sy, sy).
  const sy = -c * sin + d * cos;
  const lean = sy === 0 ? 0 : (c * cos + d * sin) / sy;
  return { angle, lean, sx, sy };
};

/** A text's rotation and slant, in degrees. */
export const transformOf = (text: paper.Item): TextTransform => {
  const { angle, lean } = parts(text.matrix);
  return {
    rotation: round(angle / DEG),
    // On screen y runs down, so a lean to the right is a negative shear.
    skew: round(-Math.atan(lean) / DEG),
  };
};

/** The text turned and slanted to these angles, its centre kept. */
export const setTransform = (
  text: paper.Item,
  patch: Partial<TextTransform>
) => {
  const now = parts(text.matrix);
  const angle = patch.rotation === undefined ? now.angle : patch.rotation * DEG;
  const lean =
    patch.skew === undefined
      ? now.lean
      : -Math.tan(Math.max(-MAX_SKEW, Math.min(MAX_SKEW, patch.skew)) * DEG);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  // rotate · slant · scale, written out.
  const a = cos * now.sx;
  const b = sin * now.sx;
  const c = (cos * lean - sin) * now.sy;
  const d = (sin * lean + cos) * now.sy;
  const centre = text.position;
  const { tx, ty } = text.matrix;
  text.matrix = new paper.Matrix(a, b, c, d, tx, ty);
  text.position = centre;
};

/** The selected texts (at the top of the selection). */
export const selectedTexts = (engine: SvgEditorEngine): paper.PointText[] =>
  engine.selectedTop.filter(
    (item): item is paper.PointText => item instanceof paper.PointText
  );

/**
 * Every selected text turned or slanted to the same angle, as one undo
 * step unless `step` is false (a slider drag records its step when the
 * drag starts).
 */
export const transformSelectedText = (
  engine: SvgEditorEngine,
  patch: Partial<TextTransform>,
  step = true
) => {
  const texts = selectedTexts(engine);
  if (texts.length === 0) {
    return;
  }
  if (step) {
    engine.checkpoint();
  }
  for (const text of texts) {
    setTransform(text, patch);
  }
  engine.notify();
};
