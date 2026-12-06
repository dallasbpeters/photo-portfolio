/**
 * A Library file's brand: a tag, "brand:" and the brand kit's id.
 *
 * A tag, so a file's brands are kept, filtered, bulk-changed and read by
 * skills the way every other tag is (config/assetLibrary.ts). Shown by the
 * kit's name wherever a person reads it (tagLabel); the id is what is stored,
 * so renaming a kit changes nothing in the Library.
 */

export const BRAND_TAG_PREFIX = "brand:";

/** The tag that puts a file in a brand. */
export const brandTag = (kitId: string): string =>
  `${BRAND_TAG_PREFIX}${kitId.toLowerCase()}`;

/** The kit a tag names, or null for an ordinary tag. */
export const kitIdOfTag = (tag: string): string | null =>
  tag.startsWith(BRAND_TAG_PREFIX)
    ? tag.slice(BRAND_TAG_PREFIX.length) || null
    : null;

export const isBrandTag = (tag: string): boolean => kitIdOfTag(tag) !== null;

/** A tag as a person reads it: a brand by its kit's name. */
export const tagLabel = (
  tag: string,
  kits: readonly { id: string; name: string }[]
): string => {
  const kitId = kitIdOfTag(tag);
  if (!kitId) {
    return tag;
  }
  const kit = kits.find((k) => k.id.toLowerCase() === kitId);
  return `Brand: ${kit?.name ?? "a removed brand"}`;
};
