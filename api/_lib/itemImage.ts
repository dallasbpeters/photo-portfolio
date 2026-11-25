/**
 * The picture a board item shows now, from its stored row: what the public
 * image link (/i/<item id>) serves. The same choice the canvas makes
 * (src/boards/itemOutput.ts outputImageOf), read from the database.
 *
 * A placed picture is its edited version if it has one, else what was
 * placed; a node is the version picked on it; an element is its key image;
 * a designed frame is its last drawn render.
 */

export interface ItemImageRow {
  config?: unknown;
  image_url: string | null;
  kind: string;
  node_type?: string | null;
  photo_url?: string | null;
  result?: unknown;
}

const bag = (v: unknown): Record<string, unknown> | null =>
  typeof v === "object" && v !== null && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : null;

const WEB_ADDRESS = /^https?:\/\//;

const urlOf = (v: unknown): string | null =>
  typeof v === "string" && WEB_ADDRESS.test(v) ? v : null;

/** The images a result holds, newest shapes first, as the canvas reads them. */
const imagesOf = (result: unknown): string[] => {
  const r = bag(result);
  if (!r) {
    return [];
  }
  for (const key of ["history", "variations"]) {
    const list = r[key];
    if (Array.isArray(list)) {
      const urls = list
        .map((entry) => urlOf(bag(entry)?.url))
        .filter((u): u is string => u !== null);
      if (urls.length > 0) {
        return urls;
      }
    }
  }
  const one = urlOf(r.url);
  return one ? [one] : [];
};

export const itemImageUrl = (row: ItemImageRow): string | null => {
  const config = bag(row.config) ?? {};
  if (row.kind === "photo" || row.kind === "reference") {
    return (
      urlOf(bag(row.result)?.url) ??
      urlOf(row.image_url) ??
      urlOf(row.photo_url)
    );
  }
  if (row.kind === "frame") {
    return urlOf(config.renderUrl);
  }
  if (row.kind !== "op") {
    return null;
  }
  if (row.node_type === "element") {
    return urlOf(config.imageUrl);
  }
  const images = imagesOf(row.result);
  const picked =
    typeof config.selectedVersion === "number" ? config.selectedVersion : 0;
  return images[picked] ?? images[0] ?? null;
};
