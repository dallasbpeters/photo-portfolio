import type { CoverModel } from "../../config/coverModels.js";
import { FalError } from "./falError.js";

/**
 * What to tell someone when a model didn't draw their cover. fal's own words
 * are about its fields ("Sequence should have at most 10 items"), which says
 * nothing to the person who pressed Make; those go to the log instead.
 */

const SAFETY = /content[ _]?(?:policy|checker)|safety|nsfw|flagged|moderat/i;
const NO_MONEY = /balance|billing|credit|locked/i;
/** The runner's own words before fal's (fal.ts), which have "Image" in them. */
const PREFIX = /^Image generation failed/;
const PICTURE = /image|picture|download/i;

const forRefusal = (
  { label }: CoverModel,
  e: FalError,
  sentPictures: boolean
): string => {
  if (SAFETY.test(e.message)) {
    return `${label} turned this down as unsafe. Change the words, or try another model.`;
  }
  if (e.status === 402 || (e.status === 403 && NO_MONEY.test(e.message))) {
    return "The fal account is out of credit. Add some on fal, then try again.";
  }
  if (e.status === 429) {
    return `${label} is busy right now. Try again in a minute.`;
  }
  if (e.status >= 500) {
    return `${label} had a problem on its side. Try again, or pick another model.`;
  }
  return sentPictures && PICTURE.test(e.message)
    ? `${label} couldn't use one of the references. Take one off, or try another model.`
    : `${label} didn't accept this request, so nothing was drawn. Try another model.`;
};

export const coverRefusal = (
  model: CoverModel,
  e: unknown,
  sentPictures: boolean
): string => {
  if (e instanceof FalError) {
    const said = e.message.replace(PREFIX, "");
    return forRefusal(model, new FalError(said, e.status), sentPictures);
  }
  if (e instanceof Error && e.name === "TimeoutError") {
    return `${model.label} took too long. Try again, or pick another model.`;
  }
  return e instanceof Error ? e.message : "The cover couldn't be drawn";
};
