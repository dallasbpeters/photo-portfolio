import { hex, rgb } from "../generators/recolour";
import { circle, rect } from "./layoutKit";

/**
 * Shapes drawn behind a layout, in its accent: one setting that turns the
 * same words and type into a different-looking post. Each sits under the
 * content and keeps clear of the middle, so it decorates without competing.
 */

export interface DecorBox {
  accent: string;
  ground: string;
  H: number;
  ink: string;
  m: number;
  u: number;
  W: number;
}

const tint = (a: string, b: string, t: number) => {
  const [r1, g1, b1] = rgb(a);
  const [r2, g2, b2] = rgb(b);
  return hex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
};

const r1 = (n: number) => Math.round(n * 10) / 10;

const DECOR: Record<string, (d: DecorBox) => string> = {
  arc: ({ accent, H, u, W }) =>
    `<circle cx="${r1(W)}" cy="${r1(H)}" r="${r1(Math.min(W, H) * 0.42)}" fill="none" stroke="${accent}" stroke-width="${r1(u * 2.4)}"/>`,
  bar: ({ accent, H, u }) => rect(0, 0, u * 2.4, H, accent),
  blob: ({ accent, ground, H, W }) =>
    circle(
      W * 0.92,
      H * 0.12,
      Math.min(W, H) * 0.34,
      tint(accent, ground, 0.55)
    ),
  corner: ({ accent, H, W }) => {
    const s = Math.min(W, H) * 0.22;
    return `<polygon points="${r1(W)},${r1(H - s)} ${r1(W)},${r1(H)} ${r1(W - s)},${r1(H)}" fill="${accent}"/>`;
  },
  dots: ({ ink, ground, H, u, W }) => {
    const step = u * 4.4;
    const out: string[] = [];
    const colour = tint(ink, ground, 0.82);
    for (let y = step / 2; y < H; y += step) {
      for (let x = step / 2; x < W; x += step) {
        out.push(`M${r1(x)} ${r1(y)}h0.01`);
      }
    }
    return `<path d="${out.join("")}" stroke="${colour}" stroke-width="${r1(u * 0.7)}" stroke-linecap="round"/>`;
  },
  frame: ({ accent, H, m, u, W }) =>
    `<rect x="${r1(m * 0.5)}" y="${r1(m * 0.5)}" width="${r1(W - m)}" height="${r1(H - m)}" fill="none" stroke="${accent}" stroke-width="${r1(u * 0.5)}"/>`,
  grid: ({ ink, ground, H, u, W }) => {
    const step = Math.min(W, H) / 8;
    const colour = tint(ink, ground, 0.86);
    const lines: string[] = [];
    for (let x = step; x < W; x += step) {
      lines.push(`M${r1(x)} 0V${r1(H)}`);
    }
    for (let y = step; y < H; y += step) {
      lines.push(`M0 ${r1(y)}H${r1(W)}`);
    }
    return `<path d="${lines.join("")}" stroke="${colour}" stroke-width="${r1(Math.max(1, u * 0.15))}" fill="none"/>`;
  },
  stripes: ({ accent, ground, H, u, W }) => {
    const colour = tint(accent, ground, 0.5);
    const w = u * 1.6;
    const band = Math.min(W, H) * 0.3;
    const out: string[] = [];
    for (let i = 0; i < 6; i += 1) {
      const x = W - band + i * w * 2.2;
      out.push(
        `<polygon points="${r1(x)},0 ${r1(x + w)},0 ${r1(x + w - band)},${r1(band)} ${r1(x - band)},${r1(band)}" fill="${colour}"/>`
      );
    }
    return out.join("");
  },
};

export const DECOR_OPTIONS = [
  { label: "None", value: "none" },
  { label: "Dot grid", value: "dots" },
  { label: "Line grid", value: "grid" },
  { label: "Frame", value: "frame" },
  { label: "Corner", value: "corner" },
  { label: "Circle", value: "blob" },
  { label: "Arc", value: "arc" },
  { label: "Stripes", value: "stripes" },
  { label: "Side bar", value: "bar" },
];

export const decor = (kind: unknown, d: DecorBox): string =>
  DECOR[String(kind)]?.(d) ?? "";
