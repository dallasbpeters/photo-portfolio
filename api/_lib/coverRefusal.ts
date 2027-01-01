import { type CoverModel, coverModel } from "../../config/coverModels.js";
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
/** About a picture sent, and not a field that has "image" in its name. */
const PICTURE = /\b(?:image|picture)\b|download/i;

const forRefusal = (
  { instead, label }: CoverModel,
  e: FalError,
  sentPictures: boolean
): string => {
  const other = coverModel(instead).label;
  if (SAFETY.test(e.message)) {
    return `${label} turned this down as unsafe. Change the words, or try ${other}.`;
  }
  if (e.status === 402 || (e.status === 403 && NO_MONEY.test(e.message))) {
    return "The fal account is out of credit. Add some on fal, then try again.";
  }
  if (e.status === 429) {
    return `${label} is busy right now. Try again in a minute, or try ${other}.`;
  }
  if (e.status >= 500) {
    return `${label} had a problem on its side. Try again, or try ${other}.`;
  }
  return sentPictures && PICTURE.test(e.message)
    ? `${label} couldn't read one of your pictures, so nothing was drawn. Take one off, or try ${other}.`
    : `This page asked ${label} for something it can't do, so nothing was drawn. That's a fault in the page, not in your idea. ${other} may still work.`;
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
    return `${model.label} took too long. Try again, or try ${coverModel(model.instead).label}.`;
  }
  return e instanceof Error ? e.message : "The cover couldn't be drawn";
};
