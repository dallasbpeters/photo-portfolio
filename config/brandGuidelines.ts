/**
 * A brand's guidelines as a deep analysis, not a spec.
 *
 * Written by Claude from the kit's facts and notes (api/_lib/brandGuidelines.ts)
 * and shown on the brand guide as designed blocks — a numbered opener, a
 * statement beside a photo, value cards, voice do/don't columns. Colour and
 * type are deliberately left out: the guide's own Color and Type sections
 * already show those, and repeating hex codes and px sizes here is what made
 * the first version read like a spec rather than a brand book.
 *
 * Structured rather than one block of prose so each part renders as its own
 * designed block in the kit's own faces and colours.
 *
 * The one exception is `typography`: not the fonts themselves, which the Type
 * section already shows, but why these faces were chosen and how they work
 * together, keyed by the face's name so the guide can set each reason beside
 * its face.
 */

const clamp = (value: unknown, max: number): string =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

const asArray = (value: unknown): unknown[] =>
  Array.isArray(value) ? value : [];

/** One brand value: the word, and why it matters. */
export interface BrandValue {
  name: string;
  why: string;
}

/** One voice principle, with a line that follows it and a line that breaks it. */
export interface VoicePrinciple {
  offBrand: string;
  onBrand: string;
  principle: string;
}

/** A personality trait as a position between two poles. */
export interface PersonalityTrait {
  /** Where the brand sits, 0 (left pole) to 1 (right pole). */
  at: number;
  from: string;
  to: string;
}

/** Why one typeface was chosen, and the work it does. */
export interface FaceRationale {
  /** The typeface's name, as the kit lists it. */
  name: string;
  /** Where it is used and how: sizes, weights, the jobs it takes. */
  use: string;
  /** Why it fits: its character, its legibility, what it says about the brand. */
  why: string;
}

/** The reasoning behind the brand's type. */
export interface TypeRationale {
  /** The type's overall stance, in a sentence or two. */
  approach: string;
  faces: FaceRationale[];
  /** How the faces work together, and why the pair holds. Empty for one face. */
  pairing: string;
}

export interface BrandGuidelines {
  /**
   * The brand's own artwork, such as a pixel cloud: what it is and the rules
   * for using it, as paragraphs. Written by hand, not by the guidelines writer,
   * so a rewrite of the rest keeps it.
   */
  artwork: string;
  /** Who the brand is for, their problem, the moment they meet it. */
  audience: string;
  /** Sample headlines in the brand's voice. */
  headlines: string[];
  /** What photography should show, and avoid. */
  imagery: string;
  /** What the brand is explicitly not. */
  not: string;
  personality: PersonalityTrait[];
  /** The one positioning claim. */
  positioning: string;
  /** The brand story, a few sentences. */
  story: string;
  typography: TypeRationale;
  values: BrandValue[];
  voice: VoicePrinciple[];
}

export const EMPTY_GUIDELINES: BrandGuidelines = {
  artwork: "",
  audience: "",
  headlines: [],
  imagery: "",
  not: "",
  personality: [],
  positioning: "",
  story: "",
  typography: { approach: "", faces: [], pairing: "" },
  values: [],
  voice: [],
};

const MAX_PROSE = 1200;
const MAX_ARTWORK = 4000;
const MAX_SHORT = 240;
const MAX_VALUES = 6;
const MAX_VOICE = 6;
const MAX_TRAITS = 6;
const MAX_HEADLINES = 8;
const MAX_FACES = 8;

const sanitizeValue = (raw: unknown): BrandValue => {
  const e = (raw ?? {}) as Record<string, unknown>;
  return { name: clamp(e.name, MAX_SHORT), why: clamp(e.why, MAX_PROSE) };
};

const sanitizeVoice = (raw: unknown): VoicePrinciple => {
  const e = (raw ?? {}) as Record<string, unknown>;
  return {
    offBrand: clamp(e.offBrand, MAX_SHORT),
    onBrand: clamp(e.onBrand, MAX_SHORT),
    principle: clamp(e.principle, MAX_SHORT),
  };
};

const sanitizeTrait = (raw: unknown): PersonalityTrait => {
  const e = (raw ?? {}) as Record<string, unknown>;
  const at = Number(e.at);
  return {
    at: Number.isFinite(at) ? Math.min(Math.max(at, 0), 1) : 0.5,
    from: clamp(e.from, MAX_SHORT),
    to: clamp(e.to, MAX_SHORT),
  };
};

const sanitizeFace = (raw: unknown): FaceRationale => {
  const e = (raw ?? {}) as Record<string, unknown>;
  return {
    name: clamp(e.name, MAX_SHORT),
    use: clamp(e.use, MAX_PROSE),
    why: clamp(e.why, MAX_PROSE),
  };
};

const sanitizeTypography = (raw: unknown): TypeRationale => {
  const e = (raw ?? {}) as Record<string, unknown>;
  return {
    approach: clamp(e.approach, MAX_PROSE),
    faces: asArray(e.faces)
      .map(sanitizeFace)
      .filter((f) => f.name !== "" && (f.why !== "" || f.use !== ""))
      .slice(0, MAX_FACES),
    pairing: clamp(e.pairing, MAX_PROSE),
  };
};

const sameName = (a: string, b: string) =>
  a.trim().toLowerCase() === b.trim().toLowerCase();

/** The reasoning written for a face, matched by name; null when there is none. */
export const rationaleFor = (
  typography: TypeRationale,
  name: string
): FaceRationale | null =>
  typography.faces.find((f) => sameName(f.name, name)) ?? null;

/**
 * Whether the reasoning was written for the faces the kit has now: every face
 * has its own reason. When a face was added or swapped since, the stance and
 * the pairing describe a different set, so the guide leaves them out.
 */
export const rationaleCovers = (
  typography: TypeRationale,
  names: string[]
): boolean =>
  names.length > 0 && names.every((n) => rationaleFor(typography, n) !== null);

export const sanitizeGuidelines = (input: unknown): BrandGuidelines => {
  const raw = (input ?? {}) as Record<string, unknown>;
  return {
    artwork: clamp(raw.artwork, MAX_ARTWORK),
    audience: clamp(raw.audience, MAX_PROSE),
    headlines: asArray(raw.headlines)
      .map((h) => clamp(h, MAX_SHORT))
      .filter((h) => h !== "")
      .slice(0, MAX_HEADLINES),
    imagery: clamp(raw.imagery, MAX_PROSE),
    not: clamp(raw.not, MAX_SHORT),
    personality: asArray(raw.personality)
      .map(sanitizeTrait)
      .filter((t) => t.from !== "" && t.to !== "")
      .slice(0, MAX_TRAITS),
    positioning: clamp(raw.positioning, MAX_SHORT),
    story: clamp(raw.story, MAX_PROSE),
    typography: sanitizeTypography(raw.typography),
    values: asArray(raw.values)
      .map(sanitizeValue)
      .filter((v) => v.name !== "")
      .slice(0, MAX_VALUES),
    voice: asArray(raw.voice)
      .map(sanitizeVoice)
      .filter((p) => p.principle !== "")
      .slice(0, MAX_VOICE),
  };
};

/** Whether a kit actually states guidelines, rather than holding an empty shell. */
export const hasGuidelines = (g: BrandGuidelines): boolean =>
  Boolean(
    g.audience ||
      g.positioning ||
      g.story ||
      g.imagery ||
      g.values.length > 0 ||
      g.voice.length > 0
  );
