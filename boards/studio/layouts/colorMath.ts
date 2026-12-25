import { hex, rgb } from "../generators/recolor";

/** Contrast and mixing for the layouts' colors (layoutKit.ts). */

export const luminance = (color: string): number => {
  const [r, g, b] = rgb(color).map((n) => {
    const c = n / 255;
    return c <= 0.040_45 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
};

export const contrast = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
};

export const saturation = (color: string): number => {
  const c = rgb(color);
  return (Math.max(...c) - Math.min(...c)) / 255;
};

export const mixed = (a: string, b: string, t: number): string => {
  const [r1, g1, b1] = rgb(a);
  const [r2, g2, b2] = rgb(b);
  return hex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
};
