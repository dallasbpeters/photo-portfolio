import type { CoverModel, ReferenceUse } from "../../../config/coverModels";

/**
 * What a picture can be used for, in the words of the page. For a new cover
 * it goes in the scene; for a change, the words say what to take from it.
 */

interface Use {
  label: string;
  title: string;
  value: ReferenceUse;
}

const LIKE_IT: Use = {
  label: "Draw like it",
  title: "Takes its shading, line and finish, not what it shows",
  value: "style",
};

const FOR_NEW: Use[] = [
  LIKE_IT,
  {
    label: "Put it in",
    title: "What it shows goes in the picture, redrawn in the cover's style",
    value: "subject",
  },
];

const FOR_CHANGE: Use[] = [
  {
    label: "Go by it",
    title: "Your words say what to take from it: a thing, a pose, a shape",
    value: "subject",
  },
  LIKE_IT,
];

export const usesFor = (changing: boolean): Use[] =>
  changing ? FOR_CHANGE : FOR_NEW;

/** The use in words, as the model will have it. */
export const labelOfUse = (
  model: CoverModel,
  use: ReferenceUse,
  changing: boolean
): string =>
  (model.references === "any"
    ? usesFor(changing).find((one) => one.value === use)
    : LIKE_IT
  )?.label ?? LIKE_IT.label;
