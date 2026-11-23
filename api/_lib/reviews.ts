/**
 * Shared shapes for reviews. Same conventions as proposals.ts: the row as
 * the database returns it, the DTO the admin and the public page read, and
 * the one SELECT every read uses so list and lookup cannot drift.
 */
import { DOCS_SITE_KEY, designSystemUrl } from "../../config/docsSite.js";
import {
  type ReviewDoc,
  type ReviewStatus,
  sanitizeReviewDoc,
} from "../../config/review.js";
import {
  decisionsOf,
  type ReviewDecisions,
} from "../../config/reviewDecision.js";
import {
  feedbackOf,
  type ReviewFeedback,
} from "../../config/reviewFeedback.js";
import {
  type ProposalBrand,
  type ProposalSent,
  pickAccent,
} from "./proposals.js";
import { accessOf } from "./reviewAccess.js";
import { getSite } from "./site.js";

export interface ReviewRow {
  brand_kit_id: string | null;
  client_email?: string | null;
  client_name: string;
  created_at: string | Date;
  doc: unknown;
  id: string;
  /** The kit has component styles, so the docs site has a page for it. */
  kit_has_components?: boolean | null;
  kit_name?: string | null;
  kit_palette?: unknown;
  sent_at?: string | Date | null;
  sent_to?: string | null;
  slug: string;
  status: ReviewStatus;
  title: string;
  updated_at: string | Date;
}

export interface ReviewDto {
  brand: ProposalBrand | null;
  brandKitId: string | null;
  clientEmail: string | null;
  clientName: string;
  createdAt: string;
  /** What the client decided on each numbered note (config/reviewDecision.ts). */
  decisions: ReviewDecisions;
  /** The brand's design system page on the docs site, when it has one. */
  designSystemUrl: string | null;
  doc: ReviewDoc;
  /** What the client has said on the review page (config/reviewFeedback.ts). */
  feedback: ReviewFeedback[];
  /** Whether a password guards it. The password itself never leaves the server. */
  hasPassword: boolean;
  id: string;
  sent: ProposalSent | null;
  slug: string;
  status: ReviewStatus;
  title: string;
  updatedAt: string;
}

export type ReviewSummaryDto = Omit<
  ReviewDto,
  "decisions" | "doc" | "feedback"
> & {
  /** The board it is synced with, from its doc; null when there is none. */
  boardId: string | null;
  /** How many screens and notes it holds, for the list. */
  counts: { notes: number; screens: number };
};

const toIso = (value: string | Date): string => {
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? new Date(0).toISOString()
    : d.toISOString();
};

export const isReviewStatus = (value: unknown): value is ReviewStatus =>
  value === "draft" || value === "published";

export const rowToReviewDto = (row: ReviewRow): ReviewDto => ({
  brand: row.kit_name
    ? { accent: pickAccent(row.kit_palette), name: row.kit_name }
    : null,
  brandKitId: row.brand_kit_id,
  clientEmail: row.client_email ?? null,
  clientName: row.client_name,
  createdAt: toIso(row.created_at),
  decisions: decisionsOf(row.doc),
  designSystemUrl:
    row.kit_name && row.kit_has_components && getSite().key === DOCS_SITE_KEY
      ? designSystemUrl(row.kit_name)
      : null,
  doc: sanitizeReviewDoc(row.doc),
  feedback: feedbackOf(row.doc),
  hasPassword: accessOf(row.doc) !== null,
  id: row.id,
  sent:
    row.sent_at && row.sent_to
      ? { at: toIso(row.sent_at), to: row.sent_to }
      : null,
  slug: row.slug,
  status: row.status,
  title: row.title,
  updatedAt: toIso(row.updated_at),
});

/** The review as a visitor gets it: the brief is the designer's own. */
export const forVisitor = (dto: ReviewDto): ReviewDto => ({
  ...dto,
  doc: { ...dto.doc, brief: "", briefCoverage: [] },
});

export const rowToReviewSummary = (row: ReviewRow): ReviewSummaryDto => {
  const {
    decisions: _decisions,
    doc,
    feedback: _feedback,
    ...rest
  } = rowToReviewDto(row);
  return {
    ...rest,
    boardId: doc.boardId,
    counts: {
      notes: doc.screens.reduce((n, s) => n + s.pins.length, 0),
      screens: doc.screens.length,
    },
  };
};

export const REVIEW_SELECT = `
  r.id, r.slug, r.title, r.client_name, r.client_email, r.brand_kit_id, r.doc, r.status,
  r.sent_at, r.sent_to, r.created_at, r.updated_at,
  bk.name AS kit_name,
  v.doc -> 'palette' AS kit_palette,
  (CASE WHEN jsonb_typeof(v.doc -> 'componentStyles') = 'array'
      THEN jsonb_array_length(v.doc -> 'componentStyles') ELSE 0 END > 0
    OR coalesce(v.doc ->> 'componentsFrom', '') <> '') AS kit_has_components
  FROM reviews r
  LEFT JOIN brand_kits bk ON bk.id = r.brand_kit_id
  LEFT JOIN brand_kit_versions v ON v.id = bk.current_version_id
`;
