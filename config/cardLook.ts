import { isConceptPaint } from "./conceptColor.js";

/**
 * A card's extra look (ConceptCardPreview): a gradient fill over its color,
 * a gradient ring round its edge that can turn, and a picture or video
 * across its top or behind its words. Each part is optional.
 */

export type CardFillKind = "linear" | "radial";

export interface CardFill {
  /** A linear gradient's direction in degrees, 0 pointing up. */
  angle: number;
  /** Two to four stops. */
  colors: string[];
  kind: CardFillKind;
}

export type CardRingShow = "always" | "hover";

export interface CardRing {
  /** Two to four colors, run round the edge and back to the first. */
  colors: string[];
  show: CardRingShow;
  /** Seconds for one turn; 0 holds it still. */
  spin: number;
  /** The ring's width in px. */
  width: number;
}

export type CardMediaPlacement = "top" | "background";

export interface CardMedia {
  /** Behind the words: how much the picture is darkened, 0–90. */
  dim: number;
  fit: "cover" | "contain";
  /** Across the top: its height in px. */
  height: number;
  kind: "image" | "video";
  placement: CardMediaPlacement;
  position: "center" | "top" | "bottom";
  url: string;
}

export interface CardLook {
  fill?: CardFill;
  media?: CardMedia;
  ring?: CardRing;
}

export const CARD_RING_LIMITS = { spin: [0, 30], width: [1, 12] } as const;
export const CARD_MEDIA_LIMITS = { dim: [0, 90], height: [60, 640] } as const;
const MAX_STOPS = 4;
/** Any CSS color a picker gives: hex, a function, a kit variable, a name. */
const CSS_COLOR =
  /^(#[0-9a-f]{3,8}|(rgb|rgba|hsl|hsla|oklch|oklab|lab|lch|color)\([^;{}<>]{1,120}\)|var\(--[\w-]{1,60}(,\s*[^;{}<>()]{1,40})?\)|[a-z]{3,20})$/i;
const VIDEO = /\.(mp4|webm|mov|m4v)(\?|#|$)/i;

/** Whether a media link plays as a video or shows as a picture. */
export const cardMediaKind = (url: string): CardMedia["kind"] =>
  VIDEO.test(url) ? "video" : "image";

const within = (
  value: unknown,
  [min, max]: readonly [number, number],
  or: number
) =>
  typeof value === "number" && Number.isFinite(value)
    ? Math.min(max, Math.max(min, value))
    : or;

const oneOf = <T extends string>(list: readonly T[], value: unknown, or: T) =>
  list.includes(value as T) ? (value as T) : or;

const stops = (value: unknown): string[] =>
  (Array.isArray(value) ? value : [])
    .filter(
      (c): c is string =>
        typeof c === "string" && (isConceptPaint(c) || CSS_COLOR.test(c.trim()))
    )
    .map((c) => c.trim())
    .slice(0, MAX_STOPS);

const cleanFill = (raw: unknown): CardFill | undefined => {
  const fill = (raw ?? {}) as Partial<CardFill>;
  const colors = stops(fill.colors);
  if (colors.length < 2) {
    return;
  }
  return {
    angle: Math.round(within(fill.angle, [0, 360], 180)),
    colors,
    kind: oneOf(["linear", "radial"] as const, fill.kind, "linear"),
  };
};

const cleanRing = (raw: unknown): CardRing | undefined => {
  const ring = (raw ?? {}) as Partial<CardRing>;
  const colors = stops(ring.colors);
  if (colors.length < 2) {
    return;
  }
  return {
    colors,
    show: oneOf(["always", "hover"] as const, ring.show, "always"),
    spin: within(ring.spin, CARD_RING_LIMITS.spin, 0),
    width: Math.round(within(ring.width, CARD_RING_LIMITS.width, 2)),
  };
};

const cleanMedia = (raw: unknown): CardMedia | undefined => {
  const media = (raw ?? {}) as Partial<CardMedia>;
  const url = typeof media.url === "string" ? media.url.trim() : "";
  if (!(url.startsWith("https://") || url.startsWith("/"))) {
    return;
  }
  return {
    dim: Math.round(within(media.dim, CARD_MEDIA_LIMITS.dim, 35)),
    fit: oneOf(["cover", "contain"] as const, media.fit, "cover"),
    height: Math.round(within(media.height, CARD_MEDIA_LIMITS.height, 180)),
    kind: cardMediaKind(url),
    placement: oneOf(["top", "background"] as const, media.placement, "top"),
    position: oneOf(
      ["center", "top", "bottom"] as const,
      media.position,
      "center"
    ),
    url: url.slice(0, 2000),
  };
};

/** A stored card look, keeping only what is well formed; none when empty. */
export const cleanCardLook = (raw: unknown): CardLook | undefined => {
  if (!raw || typeof raw !== "object") {
    return;
  }
  const given = raw as Record<string, unknown>;
  const fill = cleanFill(given.fill);
  const media = cleanMedia(given.media);
  const ring = cleanRing(given.ring);
  const look: CardLook = {
    ...(fill ? { fill } : {}),
    ...(media ? { media } : {}),
    ...(ring ? { ring } : {}),
  };
  return Object.keys(look).length > 0 ? look : undefined;
};

/** The fill as a CSS background. */
export const cardFillCss = (fill: CardFill): string => {
  const list = fill.colors.join(", ");
  return fill.kind === "radial"
    ? `radial-gradient(circle at center, ${list})`
    : `linear-gradient(${fill.angle}deg, ${list})`;
};

/** The ring's colors round the edge, closed back to the first. */
export const cardRingCss = (ring: CardRing): string =>
  `conic-gradient(from var(--card-ring-angle, 0deg), ${[...ring.colors, ring.colors[0]].join(", ")})`;

/** A card look with one part set, or removed with undefined. */
export const withCardLook = <K extends keyof CardLook>(
  look: CardLook | undefined,
  key: K,
  value: CardLook[K] | undefined
): CardLook | undefined => {
  const next = Object.fromEntries(
    Object.entries({ ...look, [key]: value }).filter(
      ([, part]) => part !== undefined
    )
  ) as CardLook;
  return Object.keys(next).length > 0 ? next : undefined;
};
