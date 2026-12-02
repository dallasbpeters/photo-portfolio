/**
 * A brand kit's film: one uploaded video (a sizzle reel, a brand film) that
 * plays in the brand guide's hero. Optional; a kit without one shows its
 * cover picture there as before.
 */

export interface KitFilm {
  /** What the film is called, read out by the guide's play button. */
  label: string;
  url: string;
}

const MAX_LABEL = 80;

/** Only web links: a `javascript:` or `data:` url never reaches a player. */
const isWebUrl = (value: unknown): value is string => {
  if (typeof value !== "string" || value.length > 2000) {
    return false;
  }
  try {
    const { protocol } = new URL(value);
    return protocol === "https:" || protocol === "http:";
  } catch {
    return false;
  }
};

export function cleanKitFilm(value: unknown): KitFilm | null {
  const e = (value ?? {}) as Record<string, unknown>;
  if (!isWebUrl(e.url)) {
    return null;
  }
  return {
    label:
      typeof e.label === "string" ? e.label.trim().slice(0, MAX_LABEL) : "",
    url: e.url,
  };
}
