import type { CSSProperties } from "react";
import type { SectionFont } from "../../../config/sectionFont.js";

/** The most of the section's width (cqi) a heading or body size may take. */
const FIT_CQI = { body: 6, heading: 14 } as const;

/**
 * A section font as CSS. With `fit`, a set size is a desktop size: on a
 * narrower page it shrinks to fit the section, so words never break apart.
 */
export function fontStyle(value?: SectionFont, fit?: keyof typeof FIT_CQI) {
  if (!value) {
    return;
  }
  const { variant: _, fontStylesheet: __, ...style } = value;
  const size = style.fontSize;
  if (fit && size !== undefined && size !== null && size !== "") {
    const set = typeof size === "number" ? `${size}px` : String(size);
    return {
      ...style,
      fontSize: `min(${set}, ${FIT_CQI[fit]}cqi)`,
    } as CSSProperties;
  }
  return style as CSSProperties;
}
