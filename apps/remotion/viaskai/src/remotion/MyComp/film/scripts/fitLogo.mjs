/**
 * The kit's [via]skai SVG, fitted into the film's 642 × 190 logo frame:
 * the shapes the film draws and where its caret, sky and cursor go. Used by
 * scripts/sync-logo.mjs (writes src/logoBaked.ts) and by src/logoData.ts,
 * which fits the logo the render was given (inputProps.viaskaiLogoSvg).
 */
import { logoParts } from "./reveal.mjs";

/** Where the logo the film was made with sat in its frame. */
const FRAME = { maxX: 636.8, maxY: 175.5, minX: 6.5, minY: 12.7 };
// Keep the animated wordmark on the kit's primary brand color, even when its
// fitted source is an alternate logo variant with blue brackets.
const BRAND_ACCENT = "#00ab8c";

const union = (parts) => ({
  maxX: Math.max(...parts.map((p) => p.box.maxX)),
  maxY: Math.max(...parts.map((p) => p.box.maxY)),
  minX: Math.min(...parts.map((p) => p.box.minX)),
  minY: Math.min(...parts.map((p) => p.box.minY)),
});

const r = (n) => Math.round(n * 100) / 100;

export const fitLogo = (svg) => {
  const parts = logoParts(svg);
  const all = union([...parts.brackets, ...parts.via, ...parts.skai]);
  // As tall as the old logo, or as wide, whichever comes first; left edges
  // lined up, centred top to bottom.
  const s = Math.min(
    (FRAME.maxX - FRAME.minX) / (all.maxX - all.minX),
    (FRAME.maxY - FRAME.minY) / (all.maxY - all.minY)
  );
  const tx = FRAME.minX - all.minX * s;
  const ty = (FRAME.minY + FRAME.maxY) / 2 - ((all.minY + all.maxY) / 2) * s;
  const X = (x) => r(x * s + tx);
  const Y = (y) => r(y * s + ty);
  const via = union(parts.via);
  const skai = union(parts.skai);
  const [left] = parts.brackets;
  const FIT = { s: r(s * 1e4) / 1e4, tx: r(tx), ty: r(ty) };
  return {
    BRACKETS: parts.brackets.map((p) => p.d),
    FIT,
    FIT_TRANSFORM: `translate(${FIT.tx} ${FIT.ty}) scale(${FIT.s})`,
    LAYOUT: {
      // Where the cursor nudges the left bracket in the Logo scene.
      bracketTop: [X(left.box.maxX), Y(left.box.minY)],
      caretH: r((via.maxY - via.minY) * s + 17),
      // The caret: before the v, then after each letter of "via".
      caretX: [X(via.minX) - 12, ...parts.via.map((l) => X(l.box.maxX) + 8)],
      caretY: Y(via.minY) - 9,
      // The sky behind "skai", a little past its letters.
      sky: {
        h: r((skai.maxY - skai.minY) * s + 9),
        w: r((skai.maxX - skai.minX) * s + 11),
        x: X(skai.minX) - 6,
        y: Y(skai.minY) - 5,
      },
    },
    MINT: BRAND_ACCENT,
    SKAI: parts.skai.map((p) => p.d),
    VIA: parts.via.map((p) => p.d),
  };
};
