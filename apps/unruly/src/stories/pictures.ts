import pictures from "./images.json";
import type { Story } from "./model";
import made from "./story-images.json";

/**
 * Every story's picture, made with the UnrulyAuthors model trained on the
 * brand (trained/unrulyauthrim9): the sample stories each have their own,
 * made from their headline (story-images.json); any other story gets one of
 * 45 made of the subjects the stories are about (images.json), always the
 * same one for the same story.
 */

const ownPictures: Record<string, string> = made;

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

/** The story with the picture made for it, its own, or one of the set. */
export const withPicture = (story: Story): Story => ({
  ...story,
  image: ownPictures[story.id] ?? story.image ?? pictureFor(story.id),
});
