import type { ResumeContent } from "./resumeContent.ts";
import { cleanResumeLayout } from "./resumeLayout.ts";
import { type ResumeDesign, templateDesign } from "./resumeTemplates.ts";
import { cleanResumeTheme } from "./resumeTheme.ts";

/**
 * A resume as the site keeps it: its words (resumeContent.ts) and its design
 * (a layout tree and a theme). It has its own address, /resume/:slug, shown
 * to everyone once it is published.
 */

export type ResumeStatus = "draft" | "published";

export interface ResumeSummary {
  id: string;
  slug: string;
  status: ResumeStatus;
  title: string;
  updatedAt: string;
}

export interface ResumeRecord extends ResumeSummary {
  content: ResumeContent;
  design: ResumeDesign;
}

export const MAX_RESUME_TITLE = 120;
export const MAX_RESUME_SLUG = 60;

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const NOT_SLUG = /[^a-z0-9]+/g;
const EDGE_HYPHENS = /^-+|-+$/g;

/** A title as an address: "Ada Lovelace" is "ada-lovelace". */
export const resumeSlugOf = (title: string): string =>
  title
    .toLowerCase()
    .replace(NOT_SLUG, "-")
    .replace(EDGE_HYPHENS, "")
    .slice(0, MAX_RESUME_SLUG)
    .replace(EDGE_HYPHENS, "");

/** A well-formed address, or null. */
export const cleanResumeSlug = (value: unknown): string | null => {
  const slug = typeof value === "string" ? value.trim().toLowerCase() : "";
  return slug.length <= MAX_RESUME_SLUG && SLUG.test(slug) ? slug : null;
};

export const isResumeStatus = (value: unknown): value is ResumeStatus =>
  value === "draft" || value === "published";

/** A stored or posted design; a broken one falls back to Classic. */
export const cleanResumeDesign = (value: unknown): ResumeDesign => {
  const raw =
    value && typeof value === "object"
      ? (value as Record<string, unknown>)
      : {};
  const layout = cleanResumeLayout(raw.layout);
  return layout
    ? { layout, theme: cleanResumeTheme(raw.theme) }
    : templateDesign("classic");
};

/** The address a resume is shown at. */
export const resumePath = (slug: string): string =>
  `/resume/${encodeURIComponent(slug)}`;
