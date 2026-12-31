/**
 * Pictures of the product kept in a brand kit: one per screen or feature,
 * each in a light and a dark version, for decks, posts and pages. The kit
 * stores links and the size they were made at; the guide shows them and hands
 * out the files.
 */

export interface KitScreen {
  /** The picture for a dark ground. */
  dark: string;
  height: number;
  id: string;
  /** The picture for a light ground. */
  light: string;
  name: string;
  /** What the picture shows; also its description for a screen reader. */
  note: string;
  width: number;
}

export const MAX_SCREENS = 48;
const MAX_NAME = 80;
const MAX_NOTE = 300;
const MAX_URL = 2000;
const MAX_SIDE = 8000;
const ID = /^[\w-]{1,64}$/;

const text = (value: unknown, max: number) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

/** A file on this site ("/kits/…") or a web address, never a script. */
export const isPictureUrl = (value: string): boolean => {
  if (value.startsWith("/")) {
    return !(value.startsWith("//") || value.includes("\\"));
  }
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
};

const side = (value: unknown): number | null => {
  const n = typeof value === "number" ? Math.round(value) : Number.NaN;
  return n >= 1 && n <= MAX_SIDE ? n : null;
};

/** One screen, or null when it lacks an id, a name, a size or a picture. */
export const cleanKitScreen = (value: unknown): KitScreen | null => {
  const e = (value ?? {}) as Record<string, unknown>;
  const id = text(e.id, MAX_NAME);
  const name = text(e.name, MAX_NAME);
  const light = text(e.light, MAX_URL);
  const dark = text(e.dark, MAX_URL);
  const width = side(e.width);
  const height = side(e.height);
  if (!(ID.test(id) && name && width && height)) {
    return null;
  }
  if (!(isPictureUrl(light) && isPictureUrl(dark))) {
    return null;
  }
  return {
    dark,
    height,
    id,
    light,
    name,
    note: text(e.note, MAX_NOTE),
    width,
  };
};

/** The list in its order; an id used twice keeps its first screen. */
export const cleanKitScreens = (value: unknown): KitScreen[] => {
  const seen = new Set<string>();
  const out: KitScreen[] = [];
  for (const item of Array.isArray(value) ? value : []) {
    const screen = cleanKitScreen(item);
    if (screen && !seen.has(screen.id) && out.length < MAX_SCREENS) {
      seen.add(screen.id);
      out.push(screen);
    }
  }
  return out;
};
