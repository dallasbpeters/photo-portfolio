import type { Font } from "opentype.js";
import { parseFontRef } from "../../../../config/fontRef";
import { apiBase, jsonHeaders } from "../../../services/portfolioService";
import { localFontFile } from "./localFonts";
import { OUTLINE_FONTS } from "./outlineFonts";

/**
 * Type as vector outlines, for tools whose words have to stay vector: an
 * SVG on the board can't load web fonts, so the letters go in as paths.
 * Faces are parsed with opentype.js from the site's own font files, once
 * each, and kept. Until one has loaded, `fontFor` answers null and asks for
 * it; the preview redraws when it arrives.
 */

export const OUTLINE_FAMILIES = Object.keys(OUTLINE_FONTS);

const loaded = new Map<string, Font>();
const loading = new Set<string>();

/** The file nearest the weight asked for. */
const fileFor = (family: string, weight: number): [string, string] | null => {
  const files = OUTLINE_FONTS[family] ?? OUTLINE_FONTS["DM Sans"];
  if (!files) {
    return null;
  }
  const weights = Object.keys(files).map(Number);
  const best = weights.reduce((a, b) =>
    Math.abs(b - weight) < Math.abs(a - weight) ? b : a
  );
  const url = files[best];
  return url ? [`${family}|${best}`, url] : null;
};

const load = async (key: string, url: string) => {
  loading.add(key);
  try {
    const [{ parse }, bytes] = await Promise.all([
      import("opentype.js"),
      fetch(url).then((r) => r.arrayBuffer()),
    ]);
    loaded.set(key, parse(bytes));
    // The previews redraw on this, as they do when a web font arrives.
    document.fonts.dispatchEvent(new Event("loadingdone"));
  } finally {
    loading.delete(key);
  }
};

/** The parsed face, or null while it loads (it's asked for). */
export const fontFor = (family: string, weight: number): Font | null => {
  const file = fileFor(family, weight);
  if (!file) {
    return null;
  }
  const [key, url] = file;
  const font = loaded.get(key);
  if (font) {
    return font;
  }
  if (!loading.has(key)) {
    void load(key, url);
  }
  return null;
};

/** Waits for the face, for a caller that can (a test, a full-size render). */
export const fontReady = async (
  family: string,
  weight: number
): Promise<Font | null> => {
  const file = fileFor(family, weight);
  if (!file) {
    return null;
  }
  if (!loaded.has(file[0])) {
    await load(file[0], file[1]);
  }
  return loaded.get(file[0]) ?? null;
};

/** A run of text as SVG path data, its baseline at (0, 0). */
export const textPath = (
  font: Font,
  text: string,
  size: number,
  /** Letter spacing in em. */
  tracking = 0
): string =>
  font.getPath(text, 0, 0, size, { letterSpacing: tracking }).toPathData(2);

/** How wide a run of text sets at a size. */
export const textWidth = (
  font: Font,
  text: string,
  size: number,
  /** Letter spacing in em. */
  tracking = 0
): number => font.getAdvanceWidth(text, size, { letterSpacing: tracking });

/** A "Letter spacing" setting (thousandths of an em) as em, kept sane. */
export const trackingOf = (value: unknown): number =>
  Math.max(-300, Math.min(600, Number(value) || 0)) / 1000;

const failed = new Set<string>();

/**
 * A face's file for outlines. An Adobe face comes from the fonts installed
 * on this computer (localFonts.ts), as a desktop app gets it; any other
 * font ref from the site's outline service.
 */
const fontBytes = async (ref: string, weight: number): Promise<ArrayBuffer> => {
  const parsed = parseFontRef(ref);
  if (parsed?.source === "adobe") {
    const bytes = await localFontFile(parsed.family, weight);
    if (!bytes) {
      throw new Error(`${parsed.family} is not installed on this computer`);
    }
    return bytes;
  }
  const query = new URLSearchParams({
    italic: "0",
    outlineFont: ref,
    weight: String(weight),
  });
  const res = await fetch(`${apiBase()}/api/brand-kits?${query}`, {
    headers: jsonHeaders(),
  });
  const type = res.headers.get("content-type") ?? "";
  if (!res.ok || type.includes("text/html") || type.includes("json")) {
    throw new Error(`No outline file for ${ref}`);
  }
  return res.arrayBuffer();
};

/** A face's file, read once and kept, for drawing its letters as shapes. */
const loadRemote = async (key: string, ref: string, weight: number) => {
  loading.add(key);
  try {
    const bytes = await fontBytes(ref, weight);
    const { parse } = await import("opentype.js");
    loaded.set(key, parse(bytes));
    document.fonts.dispatchEvent(new Event("loadingdone"));
  } catch {
    // Remembered, so a face that can't be outlined (an Adobe one not
    // installed on this computer) isn't asked for again and again.
    failed.add(key);
    // Drawn again, so the stand-in's letters show rather than none.
    document.fonts.dispatchEvent(new Event("loadingdone"));
  } finally {
    loading.delete(key);
  }
};

/**
 * Any face the site's picker offers, as outlines: one of the bundled faces
 * by name, or a font ref (brand, Google, Fontshare) read through the outline
 * service. Null while it loads; the stand-in when it can't be outlined.
 */
export const outlineFontFor = (value: string, weight: number): Font | null => {
  if (value in OUTLINE_FONTS || !parseFontRef(value)) {
    return fontFor(value in OUTLINE_FONTS ? value : "DM Sans", weight);
  }
  const key = `${value}|${weight}`;
  const font = loaded.get(key);
  if (font) {
    return font;
  }
  if (failed.has(key)) {
    return fontFor("DM Sans", weight);
  }
  if (!loading.has(key)) {
    void loadRemote(key, value, weight);
  }
  return null;
};

/** Whether a face couldn't be outlined, and the stand-in is drawn instead. */
export const outlineFontFailed = (value: string, weight: number) =>
  failed.has(`${value}|${weight}`);

/**
 * Any face the picker offers, as outlines, waiting for it to load: a bundled
 * face by name, or a font ref read through the outline service. Null when it
 * can't be outlined (an Adobe face, or a name that isn't a face) — never a
 * stand-in, since a caller drawing words for good wants the real face or to
 * be told.
 */
export const outlineFontReady = async (
  value: string,
  weight: number
): Promise<Font | null> => {
  if (value in OUTLINE_FONTS) {
    return fontReady(value, weight);
  }
  if (!parseFontRef(value)) {
    return null;
  }
  const key = `${value}|${weight}`;
  if (!(loaded.has(key) || failed.has(key))) {
    await loadRemote(key, value, weight);
  }
  return loaded.get(key) ?? null;
};

/**
 * A face's own file, for packing into an SVG so a picture of it draws the
 * face (an SVG shown as an image can't load fonts from anywhere else). The
 * same faces as outlineFontReady: bundled by name, or a font ref through
 * the outline service. Null when there is no file to read.
 */
export const outlineFontFile = async (
  value: string,
  weight: number
): Promise<ArrayBuffer | null> => {
  try {
    if (value in OUTLINE_FONTS) {
      const file = fileFor(value, weight);
      const res = file ? await fetch(file[1]) : null;
      return res?.ok ? await res.arrayBuffer() : null;
    }
    if (!parseFontRef(value)) {
      return null;
    }
    const query = new URLSearchParams({
      italic: "0",
      outlineFont: value,
      weight: String(weight),
    });
    const res = await fetch(`${apiBase()}/api/brand-kits?${query}`, {
      headers: jsonHeaders(),
    });
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || type.includes("text/html") || type.includes("json")) {
      return null;
    }
    return await res.arrayBuffer();
  } catch {
    return null;
  }
};
