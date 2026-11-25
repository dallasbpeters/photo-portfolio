import { type RefObject, useLayoutEffect } from "react";

/** The scramble: random glyphs, then each letter settles, left to right. */
export const SCRAMBLE = {
  /** Every glyph a scrambling letter can show. */
  chars: "abcdefghijklmnopqrstuvwxyz0123456789#%&*+=/<>",
  /** Seconds between one letter settling and the next. */
  each: 0.055,
  /** Seconds before the first letter settles. */
  lead: 0.35,
  /** Seconds a leaving word scrambles before it is gone. */
  out: 0.35,
  /** Seconds between new glyphs on one letter. */
  tick: 0.05,
};

/**
 * Drive the scramble on every letter in the stage. Each letter carries its
 * timeline in data attributes: when its word arrives, when it settles and
 * when its word leaves. Between arriving and settling, and while leaving,
 * it shows a random glyph over its own (data-show); otherwise its own. One
 * loop for the whole stage, reading the same clock as the CSS animations,
 * which start when the stage mounts. A held step draws one frame at `held`.
 */
export const useScramble = (
  stage: RefObject<HTMLDivElement | null>,
  held: number | null,
  /** Whether the stage has rendered its words yet. */
  ready: boolean
) => {
  // biome-ignore lint/correctness/useExhaustiveDependencies: `ready` starts it once the words exist.
  useLayoutEffect(() => {
    const root = stage.current;
    if (!root) {
      return;
    }
    const letters = [
      ...root.querySelectorAll<HTMLElement>(".process-sequence__letter"),
    ].map((el) => ({
      el,
      in: Number(el.dataset.in),
      out: el.dataset.out ? Number(el.dataset.out) : Number.POSITIVE_INFINITY,
      settle: Number(el.dataset.settle),
    }));
    const pick = () =>
      SCRAMBLE.chars[Math.floor(Math.random() * SCRAMBLE.chars.length)];
    const draw = (t: number) => {
      for (const l of letters) {
        const scrambling =
          (t >= l.in && t < l.settle) ||
          (t >= l.out && t < l.out + SCRAMBLE.out);
        if (scrambling) {
          l.el.dataset.show = pick();
        } else if (l.el.dataset.show) {
          delete l.el.dataset.show;
        }
      }
    };
    if (held !== null) {
      draw(held);
      return;
    }
    const start = performance.now();
    let last = -1;
    let frame = 0;
    const loop = (now: number) => {
      const t = (now - start) / 1000;
      if (t - last >= SCRAMBLE.tick) {
        last = t;
        draw(t);
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [stage, held, ready]);
};
