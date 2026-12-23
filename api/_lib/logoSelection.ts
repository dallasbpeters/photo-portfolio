import type { LogoEntry } from "../../config/brandKit.js";
import {
  type BrandLogoOption,
  type BrandLogoSelection,
  LOGO_COMMENT_SECTION,
} from "../../config/brandLogoSelection.js";
import { normalizeCommentBody } from "../../config/richComment.js";
import {
  kitCommentAction,
  listKitComments,
  type Out,
} from "./brandKitComments.js";
import type { getSql } from "./db.js";

type Sql = ReturnType<typeof getSql>;

type Logo = Pick<LogoEntry, "label" | "url">;

interface Client {
  email: string;
  role: string;
  userId: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MIN_RATING = 1;
const MAX_RATING = 5;

interface OptionRow {
  active: boolean;
  id: string;
  label: string;
  logo_url: string;
  my_rating: number | null;
  my_selected: boolean | null;
  rating_average: number | string | null;
  rating_count: number | string;
  selection_count: number | string;
  sort_order: number;
}

/** What every client answered is the studio's to see, not another client's. */
const optionOf = (row: OptionRow, totals: boolean): BrandLogoOption => ({
  active: row.active,
  id: row.id,
  label: row.label,
  rating: row.my_rating,
  ratingAverage:
    totals && row.rating_average !== null ? Number(row.rating_average) : null,
  ratingCount: totals ? Number(row.rating_count) : 0,
  selected: row.my_selected ?? false,
  selectionCount: totals ? Number(row.selection_count) : 0,
  sortOrder: row.sort_order,
  url: row.logo_url,
});

interface ListOptions {
  /** The studio's editor also lists the options it has switched off. */
  includeInactive: boolean;
  /**
   * The kit's logos now. An option whose logo has left the kit is not shown
   * to a client, though its answers are kept.
   */
  liveUrls?: readonly string[];
  /** Every client's counts, averages and comments: for the studio only. */
  totals: boolean;
}

export async function listLogoSelection(
  sql: Sql,
  kitId: string,
  userId: string,
  { includeInactive, liveUrls, totals }: ListOptions
): Promise<BrandLogoSelection> {
  const rows = (await sql`
    SELECT o.id, o.logo_url, o.label, o.sort_order, o.active,
      mine.selected AS my_selected, mine.rating AS my_rating,
      COUNT(f.user_id) FILTER (WHERE f.rating IS NOT NULL) AS rating_count,
      ROUND(AVG(f.rating)::numeric, 1) AS rating_average,
      COUNT(f.user_id) FILTER (WHERE f.selected) AS selection_count
    FROM brand_kit_logo_options o
    LEFT JOIN brand_kit_logo_feedback f ON f.option_id = o.id
    LEFT JOIN brand_kit_logo_feedback mine
      ON mine.option_id = o.id AND mine.user_id = ${userId}::uuid
    WHERE o.kit_id = ${kitId}::uuid
      AND (${includeInactive} OR o.active)
    GROUP BY o.id, mine.selected, mine.rating
    ORDER BY o.sort_order, o.created_at
  `) as OptionRow[];
  const live = liveUrls ? new Set(liveUrls) : null;
  const shown = live ? rows.filter((row) => live.has(row.logo_url)) : rows;
  if (shown.length === 0) {
    return { comments: [], options: [] };
  }
  return {
    comments: await listKitComments(
      sql,
      kitId,
      LOGO_COMMENT_SECTION,
      shown.map((row) => row.id),
      // The studio reads every thread; a client, the ones they started.
      totals ? null : userId
    ),
    options: shown.map((row) => optionOf(row, totals)),
  };
}

/** The addresses asked for, once each, in the order they were given. */
const urlsOf = (raw: unknown[]): string[] => [
  ...new Set(
    raw.flatMap((item) => {
      const url = (item as { url?: unknown } | null)?.url;
      return typeof url === "string" ? [url] : [];
    })
  ),
];

export async function saveLogoOptions(
  sql: Sql,
  kitId: string,
  raw: unknown,
  kitLogos: readonly Logo[]
): Promise<Out> {
  if (!Array.isArray(raw)) {
    return { body: { error: "Choose logos from this brand kit" }, status: 400 };
  }
  const available = new Map(kitLogos.map((logo) => [logo.url, logo.label]));
  const urls = urlsOf(raw);
  if (urls.some((url) => !available.has(url))) {
    return {
      body: { error: "A selected logo is no longer in this brand kit" },
      status: 400,
    };
  }
  // One transaction: a failed insert must not leave every option switched off.
  await sql.transaction([
    sql`
      UPDATE brand_kit_logo_options
      SET active = false
      WHERE kit_id = ${kitId}::uuid
    `,
    ...urls.map(
      (url, sortOrder) => sql`
        INSERT INTO brand_kit_logo_options (kit_id, logo_url, label, sort_order)
        VALUES (${kitId}::uuid, ${url}, ${available.get(url) ?? "Logo"}, ${sortOrder})
        ON CONFLICT (kit_id, logo_url) DO UPDATE SET
          label = EXCLUDED.label,
          sort_order = EXCLUDED.sort_order,
          active = true
      `
    ),
  ]);
  return { body: { ok: true }, status: 200 };
}

const isRating = (value: unknown): value is number =>
  typeof value === "number" &&
  Number.isInteger(value) &&
  value >= MIN_RATING &&
  value <= MAX_RATING;

/** Why this client may not answer about this option; null when they may. */
const refusal = async (
  sql: Sql,
  kitId: string,
  user: Client,
  optionId: string
): Promise<Out | null> => {
  if (!UUID.test(optionId)) {
    return { body: { error: "Choose a logo first" }, status: 400 };
  }
  const [option] = (await sql`
    SELECT id FROM brand_kit_logo_options
    WHERE id = ${optionId}::uuid AND kit_id = ${kitId}::uuid AND active
    LIMIT 1
  `) as { id: string }[];
  if (!option) {
    return { body: { error: "That logo is no longer available" }, status: 404 };
  }
  if (user.role !== "member") {
    return {
      body: { error: "Only clients can respond to logo options" },
      status: 403,
    };
  }
  return null;
};

/**
 * A client's choice or rating of one option. Only what was sent changes, so
 * a rating and a selection saved a moment apart cannot undo each other.
 */
export async function saveLogoFeedback(
  sql: Sql,
  kitId: string,
  user: Client,
  body: Record<string, unknown>
): Promise<Out> {
  const optionId = typeof body.optionId === "string" ? body.optionId : "";
  const refused = await refusal(sql, kitId, user, optionId);
  if (refused) {
    return refused;
  }
  const { rating, selected } = body;
  const hasRating = rating !== undefined;
  const hasSelected = selected !== undefined;
  const ratingOk = !hasRating || rating === null || isRating(rating);
  const selectedOk = !hasSelected || typeof selected === "boolean";
  if (!((hasRating || hasSelected) && ratingOk && selectedOk)) {
    return {
      body: { error: "Choose a rating from one to five" },
      status: 400,
    };
  }
  await sql`
    INSERT INTO brand_kit_logo_feedback (option_id, user_id, selected, rating)
    VALUES (
      ${optionId}::uuid, ${user.userId}::uuid,
      ${selected === true}, ${isRating(rating) ? rating : null}::smallint
    )
    ON CONFLICT (option_id, user_id) DO UPDATE SET
      selected = CASE WHEN ${hasSelected}::boolean
        THEN EXCLUDED.selected ELSE brand_kit_logo_feedback.selected END,
      rating = CASE WHEN ${hasRating}::boolean
        THEN EXCLUDED.rating ELSE brand_kit_logo_feedback.rating END,
      updated_at = now()
  `;
  return { body: { ok: true }, status: 200 };
}

/** A client's comment on one option, kept with the kit's other comments. */
export async function addLogoComment(
  sql: Sql,
  kitId: string,
  user: Client,
  body: Record<string, unknown>
): Promise<Out> {
  const optionId = typeof body.optionId === "string" ? body.optionId : "";
  const refused = await refusal(sql, kitId, user, optionId);
  if (refused) {
    return refused;
  }
  const commentBody = normalizeCommentBody(body.body);
  if (!commentBody) {
    return { body: { error: "Write a comment first" }, status: 400 };
  }
  return await kitCommentAction(
    sql,
    kitId,
    {
      anchor: optionId,
      body: commentBody,
      comment: "add",
      section: LOGO_COMMENT_SECTION,
    },
    user.email,
    user.userId
  );
}
