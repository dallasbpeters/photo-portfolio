/**
 * A brand kit's short address: /brand/pretext rather than
 * /admin/brand-kits/<uuid>/guide.
 *
 * Read from the kit's name, so nothing is stored and a rename follows on its
 * own. "Pretex[t]" reads "pretext": the brackets are dropped, not dashed.
 * Two kits whose names slug the same: the older id keeps the clean slug and the
 * other gets its first eight id characters added, so a link never opens the
 * wrong kit. An id still works in any link, and the page swaps it for the slug.
 *
 * Dependency-free: the guide page resolves a slug and the link builders make one.
 */

const DROPPED = /[[\]'’]/g;
const NOT_SLUGGABLE = /[^a-z0-9]+/g;
const EDGE_DASHES = /^-+|-+$/g;
const MAX_SLUG = 48;
export const KIT_UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface SluggableKit {
  id: string;
  name: string;
}

export const kitNameSlug = (name: string): string =>
  name
    .toLowerCase()
    .replace(DROPPED, "")
    .replace(NOT_SLUGGABLE, "-")
    .replace(EDGE_DASHES, "")
    .slice(0, MAX_SLUG)
    .replace(EDGE_DASHES, "");

/** Every kit's slug, distinct across the set. */
export const kitSlugs = (
  kits: readonly SluggableKit[]
): Map<string, string> => {
  const taken = new Set<string>();
  const slugs = new Map<string, string>();
  for (const kit of [...kits].sort((a, b) => a.id.localeCompare(b.id))) {
    const base = kitNameSlug(kit.name);
    const short = kit.id.replace(/-/g, "").slice(0, 8).toLowerCase();
    let slug = base && !KIT_UUID.test(base) ? base : short;
    if (taken.has(slug)) {
      slug = `${slug}-${short}`;
    }
    taken.add(slug);
    slugs.set(kit.id, slug);
  }
  return slugs;
};

/** The kit a /brand/<slug> (or an id) names, if any. */
export const kitForSlug = <K extends SluggableKit>(
  kits: readonly K[],
  param: string
): K | null => {
  const byId = kits.find((k) => k.id === param);
  if (byId) {
    return byId;
  }
  const slugs = kitSlugs(kits);
  return kits.find((k) => slugs.get(k.id) === param.toLowerCase()) ?? null;
};

/** A kit's guide, and its social posts page. */
export const brandGuidePath = (slugOrId: string) =>
  `/brand/${encodeURIComponent(slugOrId)}`;
/** The guide with its admin bar: only ever signed in, never sent out. */
export const adminGuidePath = (slugOrId: string) =>
  `/admin/brand-kits/${encodeURIComponent(slugOrId)}/guide`;
export const brandSocialPath = (slugOrId: string) =>
  `${brandGuidePath(slugOrId)}/social`;

/** The client's own Social posts page: no login, the token is the key. */
export const clientSocialPath = (slugOrId: string, token: string) =>
  `${brandSocialPath(slugOrId)}?k=${encodeURIComponent(token)}`;
