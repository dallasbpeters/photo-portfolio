/**
 * A brand kit's motion: animations that belong to the brand, each one a page
 * that plays it (an animated SVG, or an embed such as Pretex[t]'s folder
 * story). The kit stores a link, not the animation, so the animation stays
 * where it is built and the guide plays the live version.
 */

export interface KitMotion {
  /** How tall to show it, in px. Its page fills the width. */
  height: number;
  id: string;
  label: string;
  /** One or two sentences: what it shows, and where it is used. */
  note: string;
  url: string;
}

export const MAX_MOTION = 24;
export const MOTION_HEIGHT = { default: 520, max: 900, min: 160 } as const;

const MAX_LABEL = 80;
const MAX_NOTE = 400;
const ID = /^[\w-]{1,64}$/;

const text = (value: unknown, max: number) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

/** Only web pages: a `javascript:` or `data:` link never reaches a frame. */
export const isMotionUrl = (value: string): boolean => {
  try {
    const { protocol } = new URL(value);
    return protocol === "https:" || protocol === "http:";
  } catch {
    return false;
  }
};

export const newMotionId = () =>
  `motion-${Math.random().toString(36).slice(2, 10)}`;

export function cleanKitMotion(value: unknown): KitMotion[] {
  const seen = new Set<string>();
  const out: KitMotion[] = [];
  for (const item of Array.isArray(value) ? value : []) {
    const e = (item ?? {}) as Record<string, unknown>;
    const url = text(e.url, 2000);
    if (!isMotionUrl(url)) {
      continue;
    }
    let id = typeof e.id === "string" && ID.test(e.id) ? e.id : newMotionId();
    while (seen.has(id)) {
      id = newMotionId();
    }
    seen.add(id);
    const height = Number(e.height);
    out.push({
      height: Number.isFinite(height)
        ? Math.round(
            Math.min(Math.max(height, MOTION_HEIGHT.min), MOTION_HEIGHT.max)
          )
        : MOTION_HEIGHT.default,
      id,
      label: text(e.label, MAX_LABEL),
      note: text(e.note, MAX_NOTE),
      url,
    });
    if (out.length === MAX_MOTION) {
      break;
    }
  }
  return out;
}
