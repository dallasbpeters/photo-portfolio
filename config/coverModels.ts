import type { CoverSize } from "./coverScene.ts";

/**
 * The models that can draw a story cover, and what each is good for.
 *
 * A list of its own rather than the `models` table: a cover needs to know how
 * a model is told its size, its colors and its references, and what one
 * picture costs, and the table holds none of that. Every one here is on fal
 * (api/_lib/coverDraw.ts has the calls).
 */

/** What a model makes of a picture sent along with the words. */
export type ReferenceSupport =
  /** Takes none. */
  | "none"
  /** Only as a way of drawing. */
  | "style"
  /** As a way of drawing, or as something to put in the picture. */
  | "any";

export interface CoverModel {
  /** US cents for one picture, low to high, before any reference. */
  cents: (size: CoverSize) => readonly [number, number];
  /** What the file is. An SVG stays sharp at any size and can be edited. */
  format: "png" | "svg";
  id: string;
  /** The one to try when this one won't draw: the nearest in what it makes. */
  instead: string;
  label: string;
  /** What it is good for, in a line. */
  note: string;
  /** What each reference can add to the price, in cents. */
  referenceCents: number;
  references: ReferenceSupport;
  /** Part of its price fal doesn't list; said beside the cost. */
  unlisted?: string;
}

export const COVER_MODELS: readonly CoverModel[] = [
  {
    cents: (size) => size.cents,
    format: "png",
    id: "gpt",
    instead: "nano",
    label: "GPT Image 2.6 Sunburst",
    note: "The one the flat look was tested on.",
    referenceCents: 3,
    references: "any",
  },
  {
    // fal bills by the token; its own test at this size came to 7.2 to 9.4¢.
    cents: () => [7, 10],
    format: "png",
    id: "nano",
    instead: "gpt",
    label: "Nano Banana 3",
    note: "A second opinion on the same scene, and quicker.",
    referenceCents: 1,
    references: "any",
  },
  {
    cents: () => [8, 8],
    format: "svg",
    id: "recraft",
    instead: "gpt-svg",
    label: "Recraft 4.1 (SVG)",
    note: "Real vector shapes, mixed from the brand's color values.",
    referenceCents: 0,
    references: "style",
  },
  {
    cents: () => [30, 30],
    format: "svg",
    id: "recraft-pro",
    instead: "recraft",
    label: "Recraft 4.1 Pro (SVG)",
    note: "Vector with more detail, for large prints.",
    referenceCents: 0,
    references: "none",
  },
  {
    cents: (size) => size.cents,
    format: "svg",
    id: "gpt-svg",
    instead: "recraft",
    label: "GPT Image 2.6 (SVG)",
    note: "Draws the picture, then rebuilds it as vector shapes.",
    referenceCents: 3,
    references: "any",
    unlisted: "fal adds a charge for the SVG step that it doesn't list",
  },
];

const [FIRST_MODEL] = COVER_MODELS;

export const coverModel = (id: unknown): CoverModel =>
  COVER_MODELS.find((model) => model.id === id) ?? (FIRST_MODEL as CoverModel);

/**
 * The model that can change a finished picture where this one can't: it has
 * to be sent the picture, and give back the same kind of file.
 */
export const changerFor = (model: CoverModel): CoverModel =>
  model.references === "any"
    ? model
    : (COVER_MODELS.find(
        (other) => other.references === "any" && other.format === model.format
      ) ?? (FIRST_MODEL as CoverModel));

/** Recraft draws from style references on another endpoint, for 5.5¢. */
const STYLED_RECRAFT: readonly [number, number] = [5.5, 5.5];

/** GPT Image's SVG is traced from a picture once it is sent any (coverDraw.ts). */
const TRACE_CENTS = 1;

/** What `count` pictures cost in cents, low to high. */
export const coverCents = (
  model: CoverModel,
  size: CoverSize,
  count: number,
  references = 0
): readonly [number, number] => {
  const [low, high] =
    model.id === "recraft" && references > 0
      ? STYLED_RECRAFT
      : model.cents(size);
  const trace = model.id === "gpt-svg" && references > 0 ? TRACE_CENTS : 0;
  return [
    (low + trace) * count,
    (high + trace + references * model.referenceCents) * count,
  ] as const;
};

/** "about 12 to 18¢", for this many pictures. */
export const coverCost = (
  model: CoverModel,
  size: CoverSize,
  count: number,
  references = 0
): string => {
  const [low, high] = coverCents(model, size, count, references);
  return low === high ? `about ${high}¢` : `about ${low} to ${high}¢`;
};

/** How a reference is used. */
export type ReferenceUse = "style" | "subject";

export interface CoverReference {
  url: string;
  use: ReferenceUse;
}

export const MAX_COVER_REFERENCES = 4;

/**
 * The references this model can use, each in a way it can use it. Empty for a
 * model that takes none, so nothing is sent that would be paid for and lost.
 */
export const referencesFor = (
  model: CoverModel,
  references: readonly CoverReference[]
): CoverReference[] => {
  if (model.references === "none") {
    return [];
  }
  return model.references === "style"
    ? references.map(({ url }) => ({ url, use: "style" }))
    : [...references];
};
