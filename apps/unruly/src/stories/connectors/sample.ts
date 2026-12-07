import { storiesFrom } from "../model";
import sample from "../sample.json";
import type { StoryConnector } from "./types";

/** The sample stories, from the site's CMS: what shows until a source is set. */
export const sampleConnector: StoryConnector = {
  configured: () => true,
  key: "sample",
  load: () => Promise.resolve(storiesFrom(sample)),
  name: "sample stories",
};
