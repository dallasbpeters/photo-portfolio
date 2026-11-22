import { hexToOklch } from "../../../src/lib/oklch.ts";

const named: Record<string, string> = {
  black: "#000",
  white: "#fff",
};

// The exporter uses hex (including alpha), white, black, and transparent.
// Keep URLs, quoted values, comments and custom-property names intact.
const paintToken =
  /\/\*[\s\S]*?\*\/|url\([^)]*\)|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|#[\da-f]{3,8}\b|(?<![\w-])(?:white|black)(?![\w-])/gi;

export function oklchPaints(value: string) {
  return value
    .replace(paintToken, (match) => {
      const color = hexToOklch(named[match.toLowerCase()] ?? match);
      if (!color) {
        return match;
      }
      const { a, c, h, l } = color;
      if (a === 0) {
        return "transparent";
      }
      const alpha = a < 1 ? ` / ${Number(a.toFixed(5))}` : "";
      return `oklch(${Number((100 * l).toFixed(4))}% ${Number(c.toFixed(6))} ${Number(h.toFixed(3))}${alpha})`;
    })
    .replace(/oklch\(([\d.]+%? [\d.]+ [\d.]+) ([\d.]+%?)\)/g, "oklch($1 / $2)")
    .replace(/color-mix\(\s*in srgb,/g, "color-mix(in oklch,");
}
