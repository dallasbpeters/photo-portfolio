import { isConceptPaint } from "./conceptColor.js";

/**
 * A card's extra look (ConceptCardPreview): a gradient fill over its color,
 * a gradient ring round its edge that can turn, a picture or video across
 * its top or behind its words, and a circle in one corner that grows to fill
 * the card under the pointer. Each part is optional.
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
  /** Where the picture sits in its box, as CSS object-position words. */
  position: CardMediaPosition;
  url: string;
}

/** The nine places a picture can sit in its box, row by row. */
export const CARD_MEDIA_POSITIONS = [
  "top left",
  "top",
  "top right",
  "left",
  "center",
  "right",
  "bottom left",
  "bottom",
  "bottom right",
] as const;
export type CardMediaPosition = (typeof CARD_MEDIA_POSITIONS)[number];

export const CARD_EXPAND_CORNERS = [
  "top-right",
  "top-left",
  "bottom-right",
  "bottom-left",
] as const;
export type CardExpandCorner = (typeof CARD_EXPAND_CORNERS)[number];

/** A circle with an arrow in one corner; under the pointer it fills the card. */
export interface CardExpand {
  /** The circle's color, and the card's once it has grown. */
  color: string;
  corner: CardExpandCorner;
  /** The arrow's color. */
  icon: string;
  /** The words' color while the card is filled; none keeps them. */
  ink?: string;
  /** The circle's width in px. */
  size: number;
}

export interface CardLook {
  expand?: CardExpand;
  fill?: CardFill;
  media?: CardMedia;
  ring?: CardRing;
}

export const CARD_RING_LIMITS = { spin: [0, 30], width: [1, 12] } as const;
export const CARD_MEDIA_LIMITS = { dim: [0, 90], height: [60, 640] } as const;
export const CARD_EXPAND_LIMITS = { size: [32, 96] } as const;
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

const color = (value: unknown): string | undefined => {
  const [one] = stops([value]);
  return one;
};

const cleanExpand = (raw: unknown): CardExpand | undefined => {
  const expand = (raw ?? {}) as Partial<CardExpand>;
  const fill = color(expand.color);
  if (!fill) {
    return;
  }
  const ink = color(expand.ink);
  return {
    color: fill,
    corner: oneOf(CARD_EXPAND_CORNERS, expand.corner, "top-right"),
    icon: color(expand.icon) ?? "#111111",
    ...(ink ? { ink } : {}),
    size: Math.round(within(expand.size, CARD_EXPAND_LIMITS.size, 52)),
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
    position: oneOf(CARD_MEDIA_POSITIONS, media.position, "center"),
    url: url.slice(0, 2000),
  };
};

/** A stored card look, keeping only what is well formed; none when empty. */
export const cleanCardLook = (raw: unknown): CardLook | undefined => {
  if (!raw || typeof raw !== "object") {
    return;
  }
  const given = raw as Record<string, unknown>;
  const expand = cleanExpand(given.expand);
  const fill = cleanFill(given.fill);
  const media = cleanMedia(given.media);
  const ring = cleanRing(given.ring);
  const look: CardLook = {
    ...(expand ? { expand } : {}),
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
