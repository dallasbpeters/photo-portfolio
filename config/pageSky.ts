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

export interface SkyData {
  /** The collection the clouds came from, to pick it again. */
  collectionId: string;
  /** How many clouds are in the sky at once. */
  count: number;
  /** The cloud pictures (transparent PNGs work best). */
  images: string[];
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
