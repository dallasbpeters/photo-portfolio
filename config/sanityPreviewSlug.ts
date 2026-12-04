/**
 * A Site page's short preview address: /sanity-preview/<slug>. The page's
 * own slug, or its title as one when it has none (a page titled Home is
 * "home"). The Studio states the same rule in studio/previewSlug.ts, which
 * cannot import from here; _tests/config/sanityPreviewSlug.test.ts keeps the
 * two equal.
 */
const NOT_SLUG = /[^a-z0-9]+/g;
const EDGE_HYPHENS = /^-+|-+$/g;
const MAX = 80;

export const previewSlugOf = (
  doc?: { slug?: string; title?: string } | null
): string => {
  const own = (doc?.slug ?? "").trim();
  const from = own || doc?.title || "";
  const slug = from
    .toLowerCase()
    .normalize("NFKD")
    .replace(NOT_SLUG, "-")
    .replace(EDGE_HYPHENS, "")
    .slice(0, MAX);
  return slug || "page";
};

export interface PreviewTarget {
  _updatedAt?: string;
  boardId?: string;
  frameId?: string;
  home?: boolean;
  slug?: string;
  title?: string;
}

/**
 * The page a short address names: the one whose preview slug it is, the
 * latest edited when two share it (two boards may both have an About page).
 */
export const pageForSlug = <T extends PreviewTarget>(
  docs: T[],
  slug: string
): T | null => {
  const latest = (list: T[]) =>
    list
      .filter((doc) => doc.boardId && doc.frameId)
      .sort((a, b) =>
        (b._updatedAt ?? "").localeCompare(a._updatedAt ?? "")
      )[0] ?? null;
  // "home" is the home page, unless a page is itself called home.
  return (
    latest(docs.filter((doc) => previewSlugOf(doc) === slug)) ??
    (slug === "home" ? latest(docs.filter((doc) => doc.home)) : null)
  );
};
