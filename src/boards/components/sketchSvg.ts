/**
 * A Drawing node's marks as an SVG file.
 *
 * The slot keeps one address, so a sketch is saved as a picture rather than
 * as its strokes: an instance's property values are short strings, and a
 * busy drawing's points would not fit. Drawing again keeps what was there by
 * drawing the old picture underneath the new marks.
 */

export type Point = readonly [number, number];

const round = (n: number) => Math.round(n * 10) / 10;

/** One stroke as an SVG path: a dot for a tap, a polyline otherwise. */
export const strokePath = (points: readonly Point[]): string => {
  const [first, ...rest] = points;
  if (!first) {
    return "";
  }
  const start = `M${round(first[0])} ${round(first[1])}`;
  if (rest.length === 0) {
    return `${start}h0.1`;
  }
  return `${start}${rest.map(([x, y]) => `L${round(x)} ${round(y)}`).join("")}`;
};

const XML_ESCAPES: Record<string, string> = {
  '"': "&quot;",
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
};

const XML_SPECIAL = /[&<>"]/g;

const escapeXml = (value: string) =>
  value.replace(XML_SPECIAL, (c) => XML_ESCAPES[c] ?? c);

export const sketchSvg = ({
  color,
  height,
  strokes,
  under,
  width,
}: {
  color: string;
  height: number;
  strokes: readonly (readonly Point[])[];
  /** The drawing so far, kept under the new marks. */
  under: string | null;
  width: number;
}): string => {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  const stroke = Math.max(2, Math.round(Math.min(w, h) / 120));
  const paths = strokes
    .map(strokePath)
    .filter(Boolean)
    .map((d) => `<path d="${d}"/>`)
    .join("");
  const base = under
    ? `<image href="${escapeXml(under)}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet"/>`
    : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${base}<g fill="none" stroke="${escapeXml(color)}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round">${paths}</g></svg>`;
};
