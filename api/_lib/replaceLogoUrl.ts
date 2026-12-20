import { changedLogos as sharedChangedLogos } from "../../config/logoChanges.js";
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
    // Skipped where the kit already offers the new file: one option per logo.
    logoOptions: await counted(
      () => sql`
        UPDATE brand_kit_logo_options o SET logo_url = ${to}
        WHERE o.logo_url = ${from}
          AND NOT EXISTS (
            SELECT 1 FROM brand_kit_logo_options x
            WHERE x.kit_id = o.kit_id AND x.logo_url = ${to}
          )
        RETURNING o.id`
    ),
    // What is left had a twin on the new file already: it is switched off.
    logoOptionsRetired: await counted(
      () => sql`
        UPDATE brand_kit_logo_options SET active = false
        WHERE logo_url = ${from} AND active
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

/** Shared with the open canvas, which must follow the same logos. */
export const changedLogos = sharedChangedLogos;
