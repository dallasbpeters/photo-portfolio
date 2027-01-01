import { coverModel } from "../../../config/coverModels";
import type { CoverKind } from "./barMemory";
import type { CoverStudio } from "./useCoverStudio";

/** What the prompt says: its box, its button and its price. */

export type BarMode = "change" | CoverKind;

export const modeOf = ({ changing, kind }: CoverStudio): BarMode =>
  changing ? "change" : kind;

export const PLACEHOLDER: Record<BarMode, string> = {
  change: "Make the path wider",
  idea: "Checking a source before you trust it",
  pattern: "",
  scene:
    "Two rows of tall paper stacks, and one wide, empty path between them. A single sheet at the far end is the accent",
};

export const LABEL: Record<BarMode, string> = {
  change: "What should be different?",
  idea: "What is the story about?",
  pattern: "Pick a pattern, then make a few",
  scene: "What does the picture show?",
};

export const makeLabel = ({ changing, count, kind }: CoverStudio): string => {
  if (changing) {
    return "Make the change";
  }
  const what = kind === "pattern" ? "pattern" : "cover";
  return count === 1 ? `Make a ${what}` : `Make ${count} ${what}s`;
};

/** Beside the button: what a press makes, and for how much. */
export const costLine = (studio: CoverStudio): string => {
  const { changing, cost, count, kind, model, waiting } = studio;
  if (kind === "pattern" && !changing) {
    return `${count} ${count === 1 ? "pattern" : "patterns"}, free`;
  }
  if (waiting > 0) {
    return `Drawing ${waiting}. Keep this tab open.`;
  }
  const { unlisted } = changing ? coverModel(changing.model) : model;
  const what = count === 1 || changing ? "1 cover" : `${count} covers`;
  return `${what}, ${cost}${unlisted ? " or more" : ""}`;
};

const IN_BRACKETS = / \(SVG\)$/;
const EXTRA = / Sunburst$/;

/** A model's name where there is room for little else. */
export const shortModel = (label: string): string =>
  label.replace(IN_BRACKETS, " SVG").replace(EXTRA, "");

const RATIO = /[\d.]+:[\d.]+$/;

/** "16:9", from a size's label. */
export const ratioOf = ({ label }: { label: string }): string =>
  RATIO.exec(label)?.[0] ?? "1:1";
