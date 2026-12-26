import type { LogoEntry } from "../../config/brandKit.js";
import {
  type ChosenChange,
  chosenChanges,
  logoUrlFor,
} from "../../config/logoSet.js";
import type { getSql } from "./db.js";

type Sql = ReturnType<typeof getSql>;

/**
 * Placed logos follow the brand's chosen logo (config/logoSet.ts).
 *
 * A picture placed as the brand's logo keeps `config.kitLogo` = { kitId,
 * ground }. When a kit save changes the logo chosen for a ground, every such
 * picture on every board (canvases, cards, letterheads, slides: all are
 * board items) gets the new picture, so a closed board shows it next time.
 */
export async function followChosenLogo(
  sql: Sql,
  kitId: string,
  before: readonly LogoEntry[],
  after: readonly LogoEntry[]
): Promise<number> {
  return await moveLinked(sql, kitId, chosenChanges(before, after));
}

export async function moveLinked(
  sql: Sql,
  kitId: string,
  changes: readonly ChosenChange[]
): Promise<number> {
  const counts = await Promise.all(
    changes.map(async ({ ground, url }) => {
      const rows = (await sql`
        UPDATE board_items SET image_url = ${url}, thumb_url = ${url}
        WHERE config->'kitLogo'->>'kitId' = ${kitId}
          AND config->'kitLogo'->>'ground' = ${ground}
          AND image_url IS DISTINCT FROM ${url}
        RETURNING id`) as unknown[];
      return rows.length;
    })
  );
  return counts.reduce((sum, n) => sum + n, 0);
}

/**
 * Links the logos already placed: every picture showing the kit's chosen
 * light or dark logo, and not linked yet, becomes a linked copy. Run once
 * per kit from the Logos section, so nothing is linked by surprise.
 */
export async function linkPlacedLogos(
  sql: Sql,
  kitId: string,
  logos: readonly LogoEntry[]
): Promise<number> {
  const light = logoUrlFor(logos, "light");
  const dark = logoUrlFor(logos, "dark");
  // A dark ground with no logo of its own shows the light one: that copy is
  // linked as light, so it is not claimed twice.
  const wanted = [
    ["light", light],
    ["dark", dark === light ? null : dark],
  ] as const;
  const counts = await Promise.all(
    wanted.map(async ([ground, url]) => {
      if (!url) {
        return 0;
      }
      const rows = (await sql`
        UPDATE board_items
        SET config = coalesce(config, '{}'::jsonb) || jsonb_build_object(
          'kitLogo', jsonb_build_object('kitId', ${kitId}::text, 'ground', ${ground}::text)
        )
        WHERE image_url = ${url}
          AND (config IS NULL OR config->'kitLogo' IS NULL)
        RETURNING id`) as unknown[];
      return rows.length;
    })
  );
  return counts.reduce((sum, n) => sum + n, 0);
}
