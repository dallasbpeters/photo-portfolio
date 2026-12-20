/**
 * What a resume is drawn over: a Studio picture, soft color glows, and a
 * gradient blur that fades the art out toward one edge so the words stay
 * readable. One backdrop per resume, placed behind the whole page, the header
 * or the side column.
 *
 * The Studio picture is kept the way the Studio keeps one under a card
 * (boards/studio/layouts/studioBackground.ts): `{ tool, values }` as JSON, so
 * it stays what it was picked as when that tool changes later.
 */

import { isHexColor } from "./theme.js";

export type BackdropArea = "page" | "header" | "side";
export type BackdropEdge = "none" | "top" | "bottom" | "left" | "right";

export interface ResumeGlow {
  color: string;
  id: string;
  /** 0–100. */
  opacity: number;
  /** Across, as a share of the area's width, in percent. */
  size: number;
  /** Where its middle sits, in percent of the area. */
  x: number;
  y: number;
}

export interface ResumeBackdrop {
  area: BackdropArea;
  /** How far the glows spread into each other, in points. */
  blur: number;
  /** The edge the gradient blur grows toward; "none" for no blur. */
  edge: BackdropEdge;
  /** The gradient blur at its strongest, in points. */
  edgeBlur: number;
  /** How much of the area the gradient blur covers, in percent. */
  edgeReach: number;
  glows: ResumeGlow[];
  /** A Studio picture as `{ tool, values }` JSON; "" for none. */
  picture: string;
  /** 0–100. */
  pictureOpacity: number;
  /** Paper washed over the faded edge, 0–100, to keep text readable. */
  wash: number;
}

export const MAX_GLOWS = 5;
/** A Studio picture is kept with every setting it was picked with. */
const MAX_PICTURE = 40_000;

export const BACKDROP_RANGES = {
  blur: { max: 160, min: 0, step: 2 },
  edgeBlur: { max: 48, min: 0, step: 1 },
  edgeReach: { max: 100, min: 10, step: 5 },
  pictureOpacity: { max: 100, min: 0, step: 5 },
  wash: { max: 100, min: 0, step: 5 },
} as const satisfies Partial<
  Record<keyof ResumeBackdrop, { max: number; min: number; step: number }>
>;

export const GLOW_RANGES = {
  opacity: { max: 100, min: 0, step: 5 },
  size: { max: 160, min: 10, step: 2 },
  x: { max: 110, min: -10, step: 1 },
  y: { max: 110, min: -10, step: 1 },
} as const satisfies Partial<
  Record<keyof ResumeGlow, { max: number; min: number; step: number }>
>;

export const BACKDROP_AREAS: readonly BackdropArea[] = [
  "page",
  "header",
  "side",
];
export const BACKDROP_EDGES: readonly BackdropEdge[] = [
  "none",
  "top",
  "bottom",
  "left",
  "right",
];

export const NO_BACKDROP: ResumeBackdrop = {
  area: "page",
  blur: 72,
  edge: "none",
  edgeBlur: 18,
  edgeReach: 45,
  glows: [],
  picture: "",
  pictureOpacity: 100,
  wash: 0,
};

const clamp = (value: unknown, range: { max: number; min: number }) => {
  const n = Number(value);
  return Number.isFinite(n)
    ? Math.min(range.max, Math.max(range.min, n))
    : null;
};

const oneOf = <T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback: T
): T => (allowed.includes(value as T) ? (value as T) : fallback);

/** A glow somewhere new, so a second one doesn't sit on the first. */
export const newGlow = (index: number, color: string): ResumeGlow => ({
  color,
  id: Math.random().toString(36).slice(2, 10) || `glow${index}`,
  opacity: 70,
  size: 70,
  x: [85, 10, 60, 25, 95][index % 5] ?? 50,
  y: [8, 30, 95, 70, 55][index % 5] ?? 50,
});

const cleanGlow = (raw: unknown, index: number): ResumeGlow | null => {
  const glow = (raw ?? {}) as Record<string, unknown>;
  if (!isHexColor(glow.color)) {
    return null;
  }
  const base = newGlow(index, glow.color);
  return {
    color: glow.color,
    id: typeof glow.id === "string" && glow.id ? glow.id.slice(0, 40) : base.id,
    opacity: clamp(glow.opacity, GLOW_RANGES.opacity) ?? base.opacity,
    size: clamp(glow.size, GLOW_RANGES.size) ?? base.size,
    x: clamp(glow.x, GLOW_RANGES.x) ?? base.x,
    y: clamp(glow.y, GLOW_RANGES.y) ?? base.y,
  };
};

export interface StudioPicture {
  tool: string;
  values: Record<string, unknown>;
}

/** The Studio picture a backdrop holds, or null for none. */
export const pictureOf = (value: unknown): StudioPicture | null => {
  if (
    typeof value !== "string" ||
    !value.startsWith("{") ||
    value.length > MAX_PICTURE
  ) {
    return null;
  }
  try {
    const parsed = JSON.parse(value) as { tool?: unknown; values?: unknown };
    return typeof parsed.tool === "string" &&
      parsed.values !== null &&
      typeof parsed.values === "object" &&
      !Array.isArray(parsed.values)
      ? { tool: parsed.tool, values: parsed.values as Record<string, unknown> }
      : null;
  } catch {
    return null;
  }
};

const cleanPicture = (value: unknown): string =>
  pictureOf(value) ? (value as string) : "";

/** Only what a control can set, each within its range. */
export const cleanBackdrop = (raw: unknown): ResumeBackdrop => {
  const source = (raw ?? {}) as Record<string, unknown>;
  const glows = Array.isArray(source.glows) ? source.glows : [];
  const ranged = Object.fromEntries(
    Object.entries(BACKDROP_RANGES).map(([key, range]) => [
      key,
      clamp(source[key], range) ??
        NO_BACKDROP[key as keyof typeof BACKDROP_RANGES],
    ])
  ) as Pick<ResumeBackdrop, keyof typeof BACKDROP_RANGES>;
  return {
    ...ranged,
    area: oneOf(source.area, BACKDROP_AREAS, "page"),
    edge: oneOf(source.edge, BACKDROP_EDGES, "none"),
    glows: glows
      .slice(0, MAX_GLOWS)
      .map(cleanGlow)
      .filter((glow): glow is ResumeGlow => glow !== null),
    picture: cleanPicture(source.picture),
  };
};

/** Whether there is anything to draw. */
export const hasBackdrop = (backdrop: ResumeBackdrop): boolean =>
  backdrop.glows.length > 0 || backdrop.picture !== "";

/** A Studio picture for a theme: a tool, and the settings it starts from. */
export const studioPicture = (
  tool: string,
  values: Record<string, unknown> = {}
): string => JSON.stringify({ tool, values });
