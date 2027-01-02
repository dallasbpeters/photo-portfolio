import type { CoverSize } from "../../../config/coverScene";
import type { CoverKind } from "./barMemory";
import type { Themes } from "./themes/useThemes";
import type { CoverStudio } from "./useCoverStudio";

/** What the prompt says: its box, its button and its price. */

export type BarMode = "change" | CoverKind;

export const modeOf = ({ changing, kind }: CoverStudio): BarMode =>
  changing ? "change" : kind;

export const PLACEHOLDER: Record<BarMode, string> = {
  change: "Make the path wider",
  idea: "Checking a source before you trust it",
  pattern: "",
  scene: "A climber near the top of a steep ridge, small against an empty sky",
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

export const THEMED_LABEL = "What goes on the cover?";

/** What can be written for a theme, by the parts its layout has. */
export const themedPlaceholder = ({
  layout,
  slots,
}: Pick<Themes, "layout" | "slots">): string => {
  const parts = slots.map((slot) => `@${slot}`).join(", ");
  return layout?.picture === "none"
    ? `Type ${parts} and the words for each, or leave it empty`
    : `Say what the picture shows. Then ${parts} and the words for each`;
};

/** What a cover in a theme costs: its picture, when one has to be drawn. */
export const themedCost = ({
  cost,
  waiting,
}: Pick<Themes, "cost" | "waiting">): string => {
  if (waiting > 0) {
    return `Making ${waiting}. Keep this tab open.`;
  }
  return cost ? `1 cover, ${cost} for the picture` : "1 cover, free";
};

/**
 * Beside the button: what a press makes, and for how much. A picture inside a
 * cover is drawn at a size of its own, which has a price of its own.
 */
export const costLine = (studio: CoverStudio, inside?: CoverSize): string => {
  const { changing, count, kind, model, waiting } = studio;
  const cost = inside ? studio.changeCost(inside) : studio.cost;
  if (kind === "pattern" && !changing) {
    return `${count} ${count === 1 ? "pattern" : "patterns"}, free`;
  }
  if (waiting > 0) {
    return `Drawing ${waiting}. Keep this tab open.`;
  }
  const what = count === 1 || changing ? "1 cover" : `${count} covers`;
  return `${what}, ${cost}${model.unlisted ? " or more" : ""}`;
};

const IN_BRACKETS = / \(SVG\)$/;
const EXTRA = / Sunburst$/;

/** A model's name where there is room for little else. */
export const shortModel = (label: string): string =>
  label.replace(IN_BRACKETS, " SVG").replace(EXTRA, "");

const RATIO = /[\d.]+:[\d.]+$/;

/** "16:9" for a cover's own size, "LinkedIn post" or "24 × 36 in" for others. */
export const shortSize = ({ group, label }: CoverSize): string => {
  if (!group) {
    return RATIO.exec(label)?.[0] ?? "1:1";
  }
  return group === "Print" ? label : `${group} ${label.toLowerCase()}`;
};
