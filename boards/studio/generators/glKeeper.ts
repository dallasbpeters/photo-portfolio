/**
 * The one WebGL context a Studio shader keeps (backdropGl.ts, liquidGl.ts),
 * and what happens when the browser takes it away.
 *
 * A browser keeps about sixteen WebGL contexts and silently drops the
 * oldest when one more is made. A board full of halftone and cover nodes
 * can push the Studio's out. Making a new one on every frame then pushes
 * out another, which pushes out the next: the preview stutters and falls
 * back to a plain gradient with none of its effects. So a lost context is
 * made again at most once a second, and the previews are told to draw again
 * when it is back (REDRAW_EVENT).
 */

const RETRY_MS = 1000;

/** Sent on `window` when a Studio shader can draw again. */
export const REDRAW_EVENT = "studio:gl-ready";

const redraw = () => window.dispatchEvent(new Event(REDRAW_EVENT));

export const glKeeper = <T extends { gl: WebGLRenderingContext }>(
  prepare: () => T | null
): (() => T | null) => {
  // `undefined` until first asked for; `null` while WebGL is not to be had.
  let made: T | null | undefined;
  let triedAt = Number.NEGATIVE_INFINITY;
  let waiting = false;
  return () => {
    if (made && !made.gl.isContextLost()) {
      return made;
    }
    const again = made !== undefined;
    const since = performance.now() - triedAt;
    if (again && since < RETRY_MS) {
      // Too soon to take a context back: try again in a moment, then redraw.
      if (!waiting) {
        waiting = true;
        setTimeout(() => {
          waiting = false;
          redraw();
        }, RETRY_MS - since);
      }
      return null;
    }
    // Only a remake starts the wait: the first loss is made good at once.
    triedAt = again ? performance.now() : Number.NEGATIVE_INFINITY;
    made = prepare();
    if (made && again) {
      // What was drawn while it was gone was the plain stand-in.
      setTimeout(redraw, 0);
    }
    return made;
  };
};
