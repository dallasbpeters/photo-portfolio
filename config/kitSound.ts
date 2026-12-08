/**
 * A brand kit's sound tracks: music the kit's owner has licensed for this
 * client, for the client's videos (TikTok, Instagram Stories). Picked from
 * this list only, so every track a client can use is one licensed for them.
 *
 * Added by upload in the kit editor, by address, or by dropping the file
 * into the kit's Sounds folder on the Mac (kit sync).
 */

export interface KitSound {
  /** Where the licence came from, for the record: "Envato Elements, 2026". */
  credit: string;
  label: string;
  url: string;
}

export const MAX_SOUNDS = 40;
export const MAX_LABEL = 80;
export const MAX_CREDIT = 160;

/**
 * Only https: the editor is an https page (an http track is mixed content
 * the browser blocks), and kit sync downloads each track to the Mac.
 */
const isHttpsUrl = (value: unknown): value is string => {
  if (typeof value !== "string" || value.length > 2000) {
    return false;
  }
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
};

const text = (value: unknown, max: number) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

/** The kit's tracks as stored: each an https address, each once, 40 at most. */
export function cleanKitSounds(value: unknown): KitSound[] {
  const seen = new Set<string>();
  const kept: KitSound[] = [];
  for (const entry of Array.isArray(value) ? value : []) {
    const e = (entry ?? {}) as Record<string, unknown>;
    if (!isHttpsUrl(e.url) || seen.has(e.url)) {
      continue;
    }
    seen.add(e.url);
    kept.push({
      credit: text(e.credit, MAX_CREDIT),
      label: text(e.label, MAX_LABEL) || "Track",
      url: e.url,
    });
    if (kept.length >= MAX_SOUNDS) {
      break;
    }
  }
  return kept;
}
