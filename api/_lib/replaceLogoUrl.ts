import type { LogoEntry } from "../../config/brandKit.js";
import type { getSql } from "./db.js";
import { parsePublicHttpUrl } from "./httpUrl.js";

type Sql = ReturnType<typeof getSql>;

/**
 * A kit logo updated in place: the new file put wherever the old one was.
 *
 * A logo's address is copied into the places that use it, not only read from
 * the kit: a page's logo layer, a review, a proposal, a board's frame, a
 * component, a social pack. So when the Logo Type tool updates a logo, every
 * copy of the old address becomes the new one, and the logo changes across
 * the brand at once rather than leaving old copies scattered.
 *
 * Addresses are our own blob files with a random suffix, so the old one
 * appears nowhere but where the logo was used, and a text replacement in the
 * stored JSON is exact. Kit history (earlier versions) is left as it was:
 * only each kit's current version changes.
 */

/** Postgres's "relation does not exist": a patch not yet run on this site. */
const isMissingTable = (err: unknown): boolean =>
  (err as { code?: string } | null)?.code === "42P01";

/** One place's update, counted; a table this site lacks counts as none. */
const counted = async (run: () => Promise<unknown>): Promise<number> => {
  try {
    return ((await run()) as unknown[]).length;
  } catch (err) {
    if (isMissingTable(err)) {
      return 0;
    }
    throw err;
  }
};

export async function replaceLogoUrl(
  sql: Sql,
  rawOld: unknown,
  rawNew: unknown
): Promise<Record<string, number>> {
  const from =
    typeof rawOld === "string" ? parsePublicHttpUrl(rawOld.trim()) : null;
  const to =
    typeof rawNew === "string" ? parsePublicHttpUrl(rawNew.trim()) : null;
  if (!(from && to) || from === to) {
    return {};
  }
  return {
    boards: await counted(
      () => sql`
        UPDATE board_items SET
          config = replace(config::text, ${from}, ${to})::jsonb,
          result = replace(result::text, ${from}, ${to})::jsonb,
          image_url = CASE WHEN image_url = ${from} THEN ${to} ELSE image_url END,
          thumb_url = CASE WHEN thumb_url = ${from} THEN ${to} ELSE thumb_url END
        WHERE strpos(coalesce(config::text, ''), ${from}) > 0
           OR strpos(coalesce(result::text, ''), ${from}) > 0
           OR image_url = ${from} OR thumb_url = ${from}
        RETURNING id`
    ),
    components: await counted(
      () => sql`
        UPDATE brand_components SET
          layers = replace(layers::text, ${from}, ${to})::jsonb,
          props = replace(props::text, ${from}, ${to})::jsonb
        WHERE strpos(layers::text, ${from}) > 0
           OR strpos(coalesce(props::text, ''), ${from}) > 0
        RETURNING id`
    ),
    kits: await counted(
      () => sql`
        UPDATE brand_kit_versions v
        SET doc = replace(v.doc::text, ${from}, ${to})::jsonb
        FROM brand_kits k
        WHERE k.current_version_id = v.id AND strpos(v.doc::text, ${from}) > 0
        RETURNING v.id`
    ),
    library: await counted(
      () => sql`
        UPDATE collection_items SET url = ${to} WHERE url = ${from}
        RETURNING id`
    ),
    pages: await counted(
      () => sql`
        UPDATE pages SET content = replace(content::text, ${from}, ${to})::jsonb
        WHERE strpos(content::text, ${from}) > 0
        RETURNING id`
    ),
    proposals: await counted(
      () => sql`
        UPDATE proposals SET doc = replace(doc::text, ${from}, ${to})::jsonb
        WHERE strpos(doc::text, ${from}) > 0
        RETURNING id`
    ),
    reviews: await counted(
      () => sql`
        UPDATE reviews SET doc = replace(doc::text, ${from}, ${to})::jsonb
        WHERE strpos(doc::text, ${from}) > 0
        RETURNING id`
    ),
    site: await counted(
      () => sql`
        UPDATE site_settings SET theme = replace(theme::text, ${from}, ${to})::jsonb
        WHERE strpos(theme::text, ${from}) > 0
        RETURNING site_key`
    ),
    social: await counted(
      () => sql`
        UPDATE social_packs SET brand = replace(brand::text, ${from}, ${to})::jsonb
        WHERE strpos(coalesce(brand::text, ''), ${from}) > 0
        RETURNING id`
    ),
  };
}

/**
 * The logos a kit save gave a new file: each pair of old and new address.
 * A logo is the same logo when it keeps its linked component, or else its
 * name (a name used once on each side): its file changing is an update,
 * not a new logo, so the new file must reach every copy of the old one.
 */
export const changedLogos = (
  before: LogoEntry[],
  after: LogoEntry[]
): [string, string][] => {
  const once = (list: LogoEntry[], label: string) =>
    list.filter((l) => l.label === label).length === 1;
  const pairs: [string, string][] = [];
  for (const was of before) {
    const now =
      (was.componentId
        ? after.find((l) => l.componentId === was.componentId)
        : undefined) ??
      (once(before, was.label) && once(after, was.label)
        ? after.find((l) => l.label === was.label)
        : undefined);
    // Still in use by another logo, the old file stays where it is.
    const kept = after.some((l) => l.url === was.url);
    if (now?.url && was.url && now.url !== was.url && !kept) {
      pairs.push([was.url, now.url]);
    }
  }
  return pairs;
};
