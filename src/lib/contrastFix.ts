import type { PaletteEntry } from "../../config/brandKit.js";
import { paletteIds, paletteToken } from "../../config/paletteBinding.js";
import { contrastRatio } from "../../config/theme.js";
import { hexToOklch, type Oklch, oklchToHex } from "./oklch";

/**
 * Fixes for text that is too faint on its ground (WCAG 1.4.3), for the kit
 * editor's accessibility scan.
 *
 * The smallest change that passes: the text color moved in OKLCH lightness
 * only, keeping its hue and chroma, so it still reads as the same color. A
 * palette color is used instead when one passes and is about as close, so
 * the component stays bound to the palette. When the text color is not the
 * component's own (it comes from a default), the ground is moved instead.
 */

/** A little over the line, so rounding in a browser can't tip it back. */
const MARGIN = 0.1;
const STEP = 0.0025;
/** How much further than the nudged color a palette color may be. */
const PALETTE_SLACK = 1.5;
const MIN_PALETTE_REACH = 0.08;
const HEX6 = /#[\da-f]{6}/gi;

export interface Paint {
  hex: string;
  /** The palette entry it is bound to, or null for a color of its own. */
  palette: { id: string; name: string } | null;
  /** What is stored: a palette token or the hex. */
  value: string;
}

const distance = (a: Oklch, b: Oklch) => {
  const rad = (x: Oklch) => (x.h * Math.PI) / 180;
  const da = a.c * Math.cos(rad(a)) - b.c * Math.cos(rad(b));
  const db = a.c * Math.sin(rad(a)) - b.c * Math.sin(rad(b));
  return Math.hypot(a.l - b.l, da, db);
};

/** The nearest lightness, up or down, at which `hex` passes on `ground`. */
const nudged = (hex: string, ground: string, target: number) => {
  const start = hexToOklch(hex);
  if (!start) {
    return null;
  }
  const { l: startL } = start;
  const passing = (direction: 1 | -1) => {
    for (let l = startL; l >= 0 && l <= 1; l += STEP * direction) {
      const candidate = oklchToHex({ ...start, a: 1, l });
      if (contrastRatio(candidate, ground) >= target) {
        return candidate;
      }
    }
    return null;
  };
  const found = [passing(1), passing(-1)].filter(
    (c): c is string => c !== null
  );
  const away = (c: string) => distance(start, hexToOklch(c) as Oklch);
  return found.sort((a, b) => away(a) - away(b))[0] ?? null;
};

/**
 * The color to use instead of `hex` so it reaches `target` against `ground`
 * (both six-digit hex). Null when nothing at this hue can.
 */
export const passingPaint = (
  hex: string,
  ground: string,
  expected: number,
  palette: readonly PaletteEntry[]
): Paint | null => {
  const target = expected + MARGIN;
  const own = nudged(hex, ground, target);
  const start = hexToOklch(hex);
  if (!start) {
    return null;
  }
  const reach = own
    ? Math.max(
        MIN_PALETTE_REACH,
        distance(start, hexToOklch(own) as Oklch) * PALETTE_SLACK
      )
    : Number.POSITIVE_INFINITY;
  const ids = paletteIds([...palette]);
  const [best] = palette
    .map((entry, i) => ({ entry, id: ids[i], lch: hexToOklch(entry.value) }))
    .filter(
      ({ entry, lch }) => lch && contrastRatio(entry.value, ground) >= target
    )
    .map((p) => ({ ...p, away: distance(start, p.lch as Oklch) }))
    .filter((p) => p.away <= reach)
    .sort((a, b) => a.away - b.away);
  if (best) {
    return {
      hex: best.entry.value,
      palette: { id: best.id, name: best.entry.name },
      value: paletteToken(best.id, best.entry.value),
    };
  }
  return own ? { hex: own, palette: null, value: own } : null;
};

/** Keys that hold a text color, and keys that hold a ground. */
const TEXT_KEY = /^(color|headerColor|iconColor|textColor)$/;
const GROUND_KEY = /^(background|headerBackground)$/;
/** A paint bound to a kit palette token, capturing the token id. */
const KIT_TOKEN = /^var\(--kit-([a-z0-9-]+),/;

/** The color a stored paint draws, as six-digit hex, palette resolved. */
const drawnHex = (value: string, palette: Map<string, string>) => {
  const token = KIT_TOKEN.exec(value);
  const bound = token ? palette.get(token[1]) : undefined;
  return (bound ?? value.match(HEX6)?.at(-1) ?? "").toLowerCase();
};

/**
 * The look with every `key` paint that draws `from` set to `to`, and how
 * many it changed. Hover and nested parts that share the color move too.
 */
export const repaint = <T>(
  look: T,
  key: "ground" | "text",
  from: string,
  to: string,
  palette: readonly PaletteEntry[]
): { count: number; look: T } => {
  const ids = paletteIds([...palette]);
  const colors = new Map(ids.map((id, i) => [id, palette[i].value]));
  const pattern = key === "text" ? TEXT_KEY : GROUND_KEY;
  let count = 0;
  const walk = (value: unknown): unknown => {
    if (Array.isArray(value)) {
      return value.map(walk);
    }
    if (!value || typeof value !== "object") {
      return value;
    }
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => {
        if (
          typeof v === "string" &&
          pattern.test(k) &&
          drawnHex(v, colors) === from.toLowerCase()
        ) {
          count += 1;
          return [k, to];
        }
        return [k, walk(v)];
      })
    );
  };
  const next = walk(look) as T;
  return { count, look: count > 0 ? next : look };
};

export interface ContrastFailure {
  background: string;
  /** "4.5:1" as axe writes it. */
  expected: string;
  foreground: string;
  ratio: number;
}

/** Whether the failure's two colors, as they are now, already pass. */
export const passes = (failure: ContrastFailure): boolean =>
  contrastRatio(failure.foreground, failure.background) >=
  (Number.parseFloat(failure.expected) || 4.5) + MARGIN;

export interface ContrastFix<T> {
  from: string;
  look: T;
  /** Which color moved. */
  part: "ground" | "text";
  to: Paint;
}

/**
 * A look that passes this failure: its text color moved, or, when the text
 * color is not one the look sets, its ground. Null when neither can be
 * fixed here, and the failure needs a person.
 */
export const fixContrast = <T>(
  look: T,
  failure: ContrastFailure,
  palette: readonly PaletteEntry[]
): ContrastFix<T> | null => {
  const expected = Number.parseFloat(failure.expected) || 4.5;
  const fg = failure.foreground.toLowerCase();
  const bg = failure.background.toLowerCase();
  const tries = [
    {
      from: fg,
      part: "text" as const,
      to: passingPaint(fg, bg, expected, palette),
    },
    {
      from: bg,
      part: "ground" as const,
      to: passingPaint(bg, fg, expected, palette),
    },
  ];
  for (const { from, part, to } of tries) {
    if (!to) {
      continue;
    }
    const moved = repaint(look, part, from, to.value, palette);
    if (moved.count > 0) {
      return { from, look: moved.look, part, to };
    }
  }
  return null;
};

/**
 * Every failure on one look fixed in turn. Colors already moved are
 * followed: a table's rows share a ground, so the second row's failure
 * names a color the first row's fix changed, and may already pass.
 */
export const planContrastFixes = <T>(
  look: T,
  failures: readonly ContrastFailure[],
  palette: readonly PaletteEntry[]
): { fixes: ContrastFix<T>[]; look: T } => {
  let next = look;
  const fixes: ContrastFix<T>[] = [];
  const moved = new Map<string, string>();
  const now = (hex: string) =>
    moved.get(hex.toLowerCase()) ?? hex.toLowerCase();
  for (const raw of failures) {
    const failure = {
      ...raw,
      background: now(raw.background),
      foreground: now(raw.foreground),
    };
    if (passes(failure)) {
      continue;
    }
    const fix = fixContrast(next, failure, palette);
    if (!fix) {
      continue;
    }
    fixes.push(fix);
    for (const [from, to] of moved) {
      if (to === fix.from) {
        moved.set(from, fix.to.hex);
      }
    }
    moved.set(fix.from, fix.to.hex);
    next = fix.look;
  }
  return { fixes, look: next };
};
