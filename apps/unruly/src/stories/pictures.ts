import pictures from "./images.json";
import type { Story } from "./model";

/**
 * Pictures for stories that come without one: 45 made with the
 * UnrulyAuthors model trained on the brand (trained/unrulyauthrim9), each
 * of a subject the stories are about. A story always gets the same one, by
 * its id, so a picture never changes under a reader between visits.
 */

/** A steady number from the id: the same id, the same picture. */
const BIG_PRIME = 1_000_000_007;
const hash = (text: string) => {
  let h = 0;
  for (const char of text) {
    h = (h * 31 + (char.codePointAt(0) ?? 0)) % BIG_PRIME;
  }
  return h;
};

export const pictureFor = (id: string): string | null =>
  pictures.length ? (pictures[hash(id) % pictures.length]?.url ?? null) : null;

/** The story with its own picture, or one of the set. */
export const withPicture = (story: Story): Story =>
  story.image ? story : { ...story, image: pictureFor(story.id) };
