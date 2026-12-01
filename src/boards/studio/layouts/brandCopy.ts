import { useMemo } from "react";
import type { BrandKit } from "../../../services/brandKitService";
import { useActiveBrand } from "../../brand/ActiveBrand";
import { avatarLogo } from "../socialBrand";

/**
 * What the layouts can say and set in, read from the board's brand kit, so
 * an ad starts in the brand's own words and type rather than in samples.
 *
 * Read from what a kit actually holds: its name and website; the tagline
 * and button wording its site scan found (the nav's line, the primary
 * button's label); lines marked HEADLINE:, TAGLINE: or CTA: in its notes or
 * voice; its voice's sentences; its typefaces by role and its type scale;
 * its logos and on-brand pictures. Anything a kit lacks is left null and
 * the layout's own sample stands in.
 */

/** A kit color by name, for the guideline pages that label them. */
export interface NamedColor {
  name: string;
  value: string;
}

/** One step of the kit's type scale, for the typography page. */
export interface GuideTypeStyle {
  face: "body" | "headline";
  name: string;
  size: number;
  weight: number;
}

/**
 * The person and business on the brand's stationery, from lines marked
 * NAME:, TITLE:, COMPANY:, EMAIL:, PHONE: and ADDRESS: in its references or
 * voice. Null for any the kit doesn't hold: those lines are left off a
 * card, never filled with a sample.
 */
export interface BrandContact {
  address: string | null;
  company: string | null;
  email: string | null;
  name: string | null;
  phone: string | null;
  title: string | null;
}

export interface BrandCopy {
  /** The color the kit names its accent (by role, then by name), if any. */
  accent?: string | null;
  /** The color the kit names its background (by role, then by name), if any. */
  background?: string | null;
  bodyFont: string | null;
  /** The kit's colors with their names (the guideline color page). */
  colors?: NamedColor[];
  /** Who the stationery is for (BrandContact). */
  contact?: BrandContact;
  cta: string | null;
  handle: string;
  headFont: string | null;
  headline: string | null;
  /** Headlines set in capitals, as the kit's type scale says. */
  headUpper: boolean;
  headWeight: number | null;
  /** The color the kit names its text ink (by role, then by name), if any. */
  ink?: string | null;
  /** A logo that reads on a dark ground, when the kit labels one. */
  logoOnDark: string | null;
  logoUrl: string | null;
  name: string;
  /** An on-brand picture (a photograph, not a vector glyph). */
  photoUrl: string | null;
  /** Sentences from the brand's voice, for body copy and quotes. */
  sentences: string[];
  site: string;
  tagline: string | null;
  /** The kit's type scale, largest first (the typography page). */
  typeStyles?: GuideTypeStyle[];
  /** The kit's voice, whole (the voice page). */
  voice?: string;
}

const NOT_HANDLE = /[^a-z0-9_]/g;
const WWW = /^www\./;
const SENTENCE = /(?<=[.!?])\s+|\n+/;
const MARKED =
  /^\s*(HEADLINE|TAGLINE|CTA|NAME|TITLE|COMPANY|EMAIL|PHONE|ADDRESS)\s*:\s*(.+)$/gim;
const MARKED_LINE =
  /^\s*(?:HEADLINE|TAGLINE|CTA|BODY|BIO|NAME|TITLE|COMPANY|EMAIL|PHONE|ADDRESS)\s*:/i;
const PHOTO = /\.(?:jpe?g|png|webp|avif)(?:$|[?#])/i;
const ON_DARK = /on[ -]?dark|white|reverse|knock/i;
const HEAD_ROLE = /title|headline|heading|display/i;
const BODY_ROLE = /body|text|paragraph/i;
/** Adobe Fonts faces can't be outlined (their licence forbids reading them). */
const ADOBE = /^a:/;
const MIN_SENTENCE = 18;
const MAX_SENTENCE = 140;
const MAX_TAGLINE = 90;

/** "EXPLORE THE BOOK" → "Explore the book": scanned labels are often styled caps. */
export const unshout = (text: string): string => {
  const t = text.trim().replace(/\s+/g, " ");
  if (t !== t.toUpperCase() || t === t.toLowerCase()) {
    return t;
  }
  const lower = t.toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
};

/** Sentences fit for a layout: whole, not too short, not too long. */
export const sentencesOf = (text: string): string[] =>
  text
    .split(SENTENCE)
    .map((s) => s.trim())
    .filter(
      (s) =>
        s.length >= MIN_SENTENCE &&
        s.length <= MAX_SENTENCE &&
        !MARKED_LINE.test(s) &&
        !s.includes("http")
    );

const marked = (texts: string[]) => {
  const found: Partial<Record<string, string>> = {};
  for (const text of texts) {
    for (const match of text.matchAll(MARKED)) {
      const [, key = "", value = ""] = match;
      found[key.toUpperCase()] ??= value.trim();
    }
  }
  return found;
};

/** The nav's line on the brand's site, less the brand's own name. */
const scannedTagline = (kit: BrandKit): string | null => {
  for (const scan of kit.resolvedDoc.scans) {
    const nav = scan.components.find((c) => c.name === "nav")?.sample ?? "";
    const name = kit.name.trim().toLowerCase();
    let line = nav.trim();
    if (line.toLowerCase().startsWith(name)) {
      line = line.slice(name.length).trim();
    }
    if (line.split(" ").length >= 3 && line.length <= MAX_TAGLINE) {
      return unshout(line);
    }
  }
  return null;
};

const scannedCta = (kit: BrandKit): string | null => {
  for (const scan of kit.resolvedDoc.scans) {
    const button = scan.components.find((c) => c.name === "button-primary");
    if (button?.sample && button.sample.length <= 28) {
      return unshout(button.sample);
    }
  }
  return null;
};

/** The face for a role: an outlinable one first, the kit's first last. */
const faceFor = (kit: BrandKit, role: RegExp): string | null => {
  const faces = kit.resolvedDoc.typefaces.filter((f) => f.ref);
  const pick =
    faces.find((f) => role.test(f.role) && !ADOBE.test(f.ref ?? "")) ??
    faces.find((f) => !ADOBE.test(f.ref ?? "")) ??
    faces.find((f) => role.test(f.role)) ??
    faces[0];
  return pick?.ref ?? null;
};

const SEPARATORS = /[-_]+/g;
const ACCENT_WORDS = ["accent", "primary", "brand"];
const BACKGROUND_WORDS = ["background", "bg", "paper", "base"];
const INK_WORDS = ["ink", "text", "foreground", "body text"];

/**
 * The palette color the kit gives a job: a role first, then a name, as the
 * brand guide page reads it (guideTheme.ts).
 */
const namedColor = (
  palette: readonly { name?: string; role?: string; value: string }[],
  words: readonly string[]
): string | null => {
  const said = (text: string | undefined) =>
    (text ?? "").toLowerCase().replace(SEPARATORS, " ").trim();
  for (const field of ["role", "name"] as const) {
    for (const word of words) {
      const match = palette.find((entry) => said(entry[field]) === word);
      if (match) {
        return match.value.toLowerCase();
      }
    }
  }
  return null;
};

const siteOf = (websites: string[]): string | null => {
  const [first] = websites;
  if (!first) {
    return null;
  }
  try {
    return new URL(first).hostname.replace(WWW, "");
  } catch {
    return first.replace(WWW, "");
  }
};

export const brandCopyOf = (kit: BrandKit): BrandCopy => {
  const doc = kit.resolvedDoc;
  const notes = [doc.voice, ...doc.references.map((r) => r.body)];
  const marks = marked(notes);
  const sentences = sentencesOf(doc.voice);
  const tagline =
    marks.TAGLINE ??
    scannedTagline(kit) ??
    sentences.find((s) => s.length <= MAX_TAGLINE) ??
    null;
  const headStyle = doc.typeScale?.styles.find((s) => s.face === "headline");
  const handle = kit.name.toLowerCase().replace(NOT_HANDLE, "") || "yourbrand";
  return {
    accent: namedColor(doc.palette, ACCENT_WORDS),
    background: namedColor(doc.palette, BACKGROUND_WORDS),
    bodyFont: faceFor(kit, BODY_ROLE),
    colors: doc.palette.map(({ name, value }) => ({
      name: name?.trim() || value,
      value: value.toLowerCase(),
    })),
    contact: {
      address: marks.ADDRESS ?? null,
      company: marks.COMPANY ?? null,
      email: marks.EMAIL ?? null,
      name: marks.NAME ?? null,
      phone: marks.PHONE ?? null,
      title: marks.TITLE ?? null,
    },
    cta: marks.CTA ?? scannedCta(kit),
    handle,
    headFont: faceFor(kit, HEAD_ROLE),
    headline: marks.HEADLINE ?? tagline,
    headUpper: headStyle?.case === "uppercase",
    headWeight: headStyle?.weight ?? null,
    ink: namedColor(doc.palette, INK_WORDS),
    logoOnDark: doc.logos.find((l) => ON_DARK.test(l.label))?.url ?? null,
    logoUrl: avatarLogo(doc.logos),
    name: kit.name,
    photoUrl: doc.onBrand.find((url) => PHOTO.test(url)) ?? null,
    sentences: sentences.filter((s) => s !== tagline),
    site: siteOf(doc.websites) ?? `${handle}.com`,
    tagline,
    typeStyles: (doc.typeScale?.styles ?? [])
      .map(({ face, name, size, weight }) => ({ face, name, size, weight }))
      .sort((a, b) => b.size - a.size),
    voice: doc.voice.trim(),
  };
};

/** The board's chosen brand, as the layouts use it; null with none chosen. */
export const useBrandCopy = (): BrandCopy | null => {
  const kit = useActiveBrand()?.kit;
  return useMemo(() => (kit ? brandCopyOf(kit) : null), [kit]);
};
