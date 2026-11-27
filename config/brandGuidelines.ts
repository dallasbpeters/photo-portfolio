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

export interface BrandGuidelines {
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
  values: BrandValue[];
  voice: VoicePrinciple[];
}

export const EMPTY_GUIDELINES: BrandGuidelines = {
  audience: "",
  headlines: [],
  imagery: "",
  not: "",
  personality: [],
  positioning: "",
  story: "",
  values: [],
  voice: [],
};

const MAX_PROSE = 1200;
const MAX_SHORT = 240;
const MAX_VALUES = 6;
const MAX_VOICE = 6;
const MAX_TRAITS = 6;
const MAX_HEADLINES = 8;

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

export const sanitizeGuidelines = (input: unknown): BrandGuidelines => {
  const raw = (input ?? {}) as Record<string, unknown>;
  return {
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
