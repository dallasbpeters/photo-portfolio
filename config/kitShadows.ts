/**
 * A brand's shadows: one shadow colour and the named shadows drawn in it,
 * the way an elevation scale is written in CSS. The colour is stored as an
 * OKLCH triple ("25.83% 0.0045 131.41") so each layer can set its own alpha:
 * `oklch(var(--shadow-color) / 0.2)`.
 *
 * Exported as custom properties (shadowCss): --shadow-color, then
 * --shadow-<name> for each, so components and apps use them by name.
 */

export interface KitShadow {
  /** Lower-case words joined by hyphens: "elevation-low". */
  name: string;
  /** A box-shadow value; may use var(--shadow-color). */
  value: string;
}

export interface KitShadows {
  /** The OKLCH triple the shadows are drawn in, without oklch( ). */
  color: string;
  shadows: KitShadow[];
}

export const MAX_SHADOWS = 12;
const MAX_VALUE = 2000;

const NAME = /^[a-z][a-z0-9-]{0,39}$/;
/** Nothing that can end a declaration, open a rule, or load anything. */
const UNSAFE = /[;{}<>\\]|url\s*\(|expression\s*\(|@import/i;
const TRIPLE = /^\s*-?\d*\.?\d+%?\s+-?\d*\.?\d+\s+-?\d*\.?\d+\s*$/;
const SPACES = /\s+/g;
const TO_NAME = /[^a-z0-9]+/g;
const EDGE_HYPHENS = /^-+|-+$/g;

/** A name as a custom property takes it: "Elevation low" → "elevation-low". */
export const shadowName = (raw: string): string =>
  raw
    .toLowerCase()
    .replace(TO_NAME, "-")
    .replace(EDGE_HYPHENS, "")
    .slice(0, 40);

const cleanValue = (raw: unknown): string | null => {
  if (typeof raw !== "string") {
    return null;
  }
  const value = raw.replace(SPACES, " ").trim();
  return value && value.length <= MAX_VALUE && !UNSAFE.test(value)
    ? value
    : null;
};

export const sanitizeKitShadows = (raw: unknown): KitShadows | null => {
  if (!raw || typeof raw !== "object") {
    return null;
  }
  const input = raw as { color?: unknown; shadows?: unknown };
  const color =
    typeof input.color === "string" && TRIPLE.test(input.color)
      ? input.color.replace(SPACES, " ").trim()
      : "";
  const seen = new Set<string>();
  const shadows = (Array.isArray(input.shadows) ? input.shadows : [])
    .flatMap((entry): KitShadow[] => {
      const name =
        typeof entry?.name === "string" ? shadowName(entry.name) : "";
      const value = cleanValue(entry?.value);
      if (!(NAME.test(name) && value) || seen.has(name)) {
        return [];
      }
      seen.add(name);
      return [{ name, value }];
    })
    .slice(0, MAX_SHADOWS);
  return color || shadows.length > 0 ? { color, shadows } : null;
};

/** The custom properties, one declaration per line, for a :root block. */
export const shadowCss = (kit: KitShadows | null): string[] =>
  kit
    ? [
        ...(kit.color ? [`  --shadow-color: ${kit.color};`] : []),
        ...kit.shadows.map((s) => `  --shadow-${s.name}: ${s.value};`),
      ]
    : [];
