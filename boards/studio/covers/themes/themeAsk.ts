import type { CoverColors } from "../../../../config/coverScene";
import type { SafeZone } from "../../../../config/socialSizes";
import type { Measure } from "./fitWords";

/** What is typed for a cover. Named as an Airtable row would fill them. */
export interface CoverWords {
  body: string;
  headline: string;
  /** A topic, in small type. */
  label: string;
}

export type SlotName = "image" | keyof CoverWords;

/** What a face is for: running text, titles, and labels. */
export type FacePart = "body" | "headline" | "mono";

export interface ThemeAsk {
  colors: CoverColors;
  /** The weights the brand has of each face, where it says. */
  cuts?: Partial<Record<FacePart, readonly number[]>>;
  /** Which of a theme's drawings, where there is no picture. */
  drawing: number;
  /** Font refs (config/fontRef.ts); null for the board's own face. */
  faces: Record<FacePart, string | null>;
  frame: { height: number; width: number };
  /** A picture's address. */
  image: string | null;
  ink: string;
  /** The smallest type that can be read on it, where it is printed. */
  least?: number;
  /** The brand's logo for each ground, and its shape. */
  logo: Record<"dark" | "light", { aspect: number; url: string } | null>;
  measure: Measure;
  /** The brand's name, for a brand with no logo. */
  name: string;
  paper: string;
  /** What a network crops or covers, at this size. */
  safe?: SafeZone;
  /** Which ground, by its place in tonesOf. */
  tone: number;
  words: CoverWords;
}

/** The weight a face has that is closest: a browser fakes one it hasn't. */
export const nearest = (cuts: readonly number[], weight: number): number =>
  cuts.reduce(
    (best, cut) =>
      Math.abs(cut - weight) < Math.abs(best - weight) ? cut : best,
    cuts[0] ?? weight
  );
