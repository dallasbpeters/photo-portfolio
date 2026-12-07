import { paintFallback } from "./paletteBinding.js";

/**
 * A Sky section: a sky behind the whole page, with clouds from a collection
 * drifting across it at several depths and rising as the page scrolls. One
 * per page. The time of day sets the sky's colors and the clouds' tint; a
 * visitor may be given a switch between them.
 */

export const SKY_TIMES = ["dawn", "day", "dusk", "night"] as const;
export type SkyTime = (typeof SKY_TIMES)[number];

export const SKY_TIME_LABELS: Record<SkyTime, string> = {
  dawn: "Dawn",
  day: "Day",
  dusk: "Dusk",
  night: "Night",
};

/** Each time's sky, top to bottom, and the tint laid over its clouds. */
export const SKY_LOOKS: Record<
  SkyTime,
  { stars: boolean; stops: string[]; tint: string }
> = {
  dawn: {
    stars: false,
    stops: ["#26315f", "#9a7bb0", "#f6b59a"],
    tint: "rgba(255, 186, 156, 0.35)",
  },
  day: {
    stars: false,
    stops: ["#0f4fd8", "#3d8bf2", "#a9dcff"],
    tint: "",
  },
  dusk: {
    stars: false,
    stops: ["#1b1846", "#7a3e78", "#f08a5d"],
    tint: "rgba(255, 138, 108, 0.38)",
  },
  night: {
    stars: true,
    stops: ["#030716", "#0b1838", "#1d2f5e"],
    tint: "rgba(10, 20, 52, 0.62)",
  },
};

/** A time of day's own colors, set in the builder over its preset. */
export interface SkyLook {
  /** The sky's top, middle and bottom. */
  stops: string[];
  /** Laid over the clouds; empty leaves them as they are. */
  tint: string;
}

export interface SkyData {
  /** The collection the clouds came from, to pick it again. */
  collectionId: string;
  /** How many clouds are in the sky at once. */
  count: number;
  /** The cloud pictures (transparent PNGs work best). */
  images: string[];
  /** Each time of day's colors, where they differ from its preset. */
  looks: Partial<Record<SkyTime, SkyLook>>;
  /** How far the clouds rise as the page scrolls, in %. */
  parallax: number;
  /** The clouds' size, in % of the usual. */
  size: number;
  /** How fast the clouds drift, in %. */
  speed: number;
  /** Visitors get a switch between dawn, day, dusk and night. */
  switcher: boolean;
  time: SkyTime;
}

export const SKY_RANGES = {
  count: { default: 14, max: 40, min: 1 },
  parallax: { default: 100, max: 300, min: 0 },
  size: { default: 100, max: 300, min: 20 },
  speed: { default: 100, max: 400, min: 0 },
} as const;

const MAX_IMAGES = 24;
/** A plain color a canvas can paint: hex, rgb(), hsl(), oklch() or a name. */
const COLOR =
  /^(?:#[0-9a-f]{3,8}|(?:rgba?|hsla?|oklch|oklab)\([^;{}<>]{1,60}\)|[a-z]{3,20})$/i;
/**
 * A color the sky can paint. A brand swatch comes as a kit variable
 * (var(--kit-…, #hex)), which a canvas cannot read: its own hex is kept.
 */
const color = (value: unknown) => {
  if (typeof value !== "string") {
    return "";
  }
  const plain = paintFallback(value.trim());
  return COLOR.test(plain) ? plain : "";
};

/** The times whose colors were set, each kept only when well formed. */
const cleanLooks = (value: unknown): Partial<Record<SkyTime, SkyLook>> => {
  const raw =
    value && typeof value === "object"
      ? (value as Record<string, unknown>)
      : {};
  const out: Partial<Record<SkyTime, SkyLook>> = {};
  for (const time of SKY_TIMES) {
    const look = raw[time] as { stops?: unknown; tint?: unknown } | undefined;
    const stops = (Array.isArray(look?.stops) ? look.stops : [])
      .map(color)
      .slice(0, 3);
    if (stops.length === 3 && stops.every(Boolean)) {
      out[time] = { stops, tint: color(look?.tint) };
    }
  }
  return out;
};

/** A time's colors: its own where set, else its preset. */
export const skyLookOf = (sky: SkyData, time: SkyTime): SkyLook =>
  sky.looks[time] ?? {
    stops: SKY_LOOKS[time].stops,
    tint: SKY_LOOKS[time].tint,
  };
const ID = /^[\w-]{1,80}$/;

const within = (
  value: unknown,
  range: { default: number; max: number; min: number }
) =>
  typeof value === "number" && Number.isFinite(value)
    ? Math.round(Math.min(range.max, Math.max(range.min, value)))
    : range.default;

const imageUrl = (value: unknown) => {
  if (typeof value !== "string") {
    return "";
  }
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href.slice(0, 2000) : "";
  } catch {
    return "";
  }
};

export function cleanSky(value: unknown): SkyData {
  const raw =
    value && typeof value === "object"
      ? (value as Record<string, unknown>)
      : {};
  const images = (Array.isArray(raw.images) ? raw.images : [])
    .map(imageUrl)
    .filter(Boolean)
    .slice(0, MAX_IMAGES);
  return {
    collectionId:
      typeof raw.collectionId === "string" && ID.test(raw.collectionId)
        ? raw.collectionId
        : "",
    count: within(raw.count, SKY_RANGES.count),
    images: [...new Set(images)],
    looks: cleanLooks(raw.looks),
    parallax: within(raw.parallax, SKY_RANGES.parallax),
    size: within(raw.size, SKY_RANGES.size),
    speed: within(raw.speed, SKY_RANGES.speed),
    switcher: raw.switcher === true,
    time: SKY_TIMES.includes(raw.time as SkyTime)
      ? (raw.time as SkyTime)
      : "day",
  };
}

export const defaultSky = (): SkyData => cleanSky({});
