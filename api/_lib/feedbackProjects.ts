import { randomBytes } from "node:crypto";
import { and, count, desc, eq, isNull, sql } from "drizzle-orm";
import { fontRefCss, parseFontRef } from "../../config/fontRef.js";
import { defaultSiteSettings } from "../../config/siteSettings.js";
import { findFont, normalizeTheme } from "../../config/theme.js";
import {
  cleanOrigins,
  type FeedbackTheme,
  isFramerHost,
  isFramerPage,
  MAX_ORIGINS,
  MAX_PROJECT_NAME,
  newProjectKey,
} from "../../config/webFeedback.js";
import { assetComments, feedbackProjects } from "../../db/feedbackSchema.js";
import { getDb } from "./orm.js";
import { getSite } from "./site.js";
import { readSiteSettingsRow } from "./siteSettingsStore.js";

/**
 * Feedback projects: one website each, with its public key and the
 * addresses allowed to use it (db/patches/085_web_feedback.sql).
 */

export type FeedbackProject = typeof feedbackProjects.$inferSelect;

export const projectByKey = async (
  key: string
): Promise<FeedbackProject | null> => {
  const [row] = await getDb()
    .select()
    .from(feedbackProjects)
    .where(eq(feedbackProjects.key, key))
    .limit(1);
  return row ?? null;
};

export const projectById = async (
  id: string
): Promise<FeedbackProject | null> => {
  const [row] = await getDb()
    .select()
    .from(feedbackProjects)
    .where(eq(feedbackProjects.id, id))
    .limit(1);
  return row ?? null;
};

const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

/** Allowed without being listed: this site itself, and a local dev server. */
const alwaysAllowed = (origin: string): boolean =>
  getSite().origins.includes(origin) || LOCAL.test(origin);

const IP_HOST = /^[\d.]+$|^\[|:/;

/** Whether the page at an origin says Framer made it. Never throws. */
const servesFramer = async (origin: string): Promise<boolean> => {
  const url = new URL(origin);
  if (url.protocol !== "https:" || IP_HOST.test(url.hostname)) {
    return false;
  }
  if (!url.hostname.includes(".")) {
    return false;
  }
  try {
    const res = await fetch(`${origin}/`, {
      headers: { accept: "text/html" },
      redirect: "follow",
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) {
      return false;
    }
    const html = (await res.text()).slice(0, 200_000);
    return isFramerPage(html);
  } catch {
    return false;
  }
};

/** Origins already checked and found not to be Framer sites, for an hour. */
const notFramer = new Map<string, number>();
const HOUR_MS = 60 * 60 * 1000;

const isFramerSite = async (origin: string): Promise<boolean> => {
  if (isFramerHost(origin)) {
    return true;
  }
  const checked = notFramer.get(origin);
  if (checked && Date.now() - checked < HOUR_MS) {
    return false;
  }
  const yes = await servesFramer(origin);
  if (!yes) {
    notFramer.set(origin, Date.now());
  }
  return yes;
};

/**
 * Whether a page at `origin` may use the project. A Framer site adds its
 * own address the first time, when the project lets it: that is how the
 * Framer component needs no setup.
 */
export const allowOrigin = async (
  project: FeedbackProject,
  origin: string | null
): Promise<boolean> => {
  if (!origin) {
    return false;
  }
  if (project.origins.includes(origin) || alwaysAllowed(origin)) {
    return true;
  }
  if (!project.framer || project.origins.length >= MAX_ORIGINS) {
    return false;
  }
  if (!(await isFramerSite(origin))) {
    return false;
  }
  await getDb()
    .update(feedbackProjects)
    .set({
      origins: sql`array_append(${feedbackProjects.origins}, ${origin})`,
    })
    .where(eq(feedbackProjects.id, project.id));
  return true;
};

/** The font a site setting names, as a stack and a stylesheet to load. */
const widgetFont = (value: string): FeedbackTheme["font"] => {
  const own = findFont(value);
  if (own) {
    const pkg = Array.isArray(own.cuts)
      ? `@fontsource/${own.id}`
      : `@fontsource-variable/${own.id}`;
    return {
      css: `https://cdn.jsdelivr.net/npm/${pkg}/index.css`,
      stack: own.stack,
    };
  }
  const ref = parseFontRef(value);
  if (ref) {
    return {
      css: fontRefCss(ref),
      stack: `"${ref.family}", ui-sans-serif, system-ui, sans-serif`,
    };
  }
  return { css: null, stack: "ui-sans-serif, system-ui, sans-serif" };
};

/** The widget's colours and font, from the site's own settings. */
export const widgetTheme = async (): Promise<FeedbackTheme> => {
  const site = getSite();
  const row = await readSiteSettingsRow(site.key).catch(() => null);
  const theme = normalizeTheme(row?.theme, defaultSiteSettings(site).theme);
  return {
    accent: theme.accent,
    background: theme.background,
    font: widgetFont(theme.sansFont),
    foreground: theme.foreground,
    pinColors: theme.pinColors,
  };
};

// ── The admin's side ────────────────────────────────────────────────────────

export interface ProjectSummary {
  createdAt: string;
  framer: boolean;
  id: string;
  key: string;
  kitId: string | null;
  name: string;
  open: number;
  origins: string[];
}

export const listProjects = async (): Promise<ProjectSummary[]> => {
  const db = getDb();
  const rows = await db
    .select()
    .from(feedbackProjects)
    .orderBy(desc(feedbackProjects.createdAt));
  const open = await db
    .select({ n: count(), projectId: assetComments.projectId })
    .from(assetComments)
    .where(
      and(eq(assetComments.resolved, false), isNull(assetComments.parentId))
    )
    .groupBy(assetComments.projectId);
  const openBy = new Map(open.map((o) => [o.projectId, o.n]));
  return rows.map((r) => ({
    createdAt: r.createdAt.toISOString(),
    framer: r.framer,
    id: r.id,
    key: r.key,
    kitId: r.kitId,
    name: r.name,
    open: openBy.get(r.id) ?? 0,
    origins: r.origins,
  }));
};

const UUID = /^[0-9a-f-]{36}$/i;

interface ProjectFields {
  framer?: boolean;
  kitId?: string | null;
  name?: string;
  origins?: string[];
}

/** The fields an admin sent, checked; a string says what is wrong. */
export const cleanProjectFields = (
  raw: Record<string, unknown>
): ProjectFields | string => {
  const fields: ProjectFields = {};
  if ("name" in raw) {
    const name =
      typeof raw.name === "string"
        ? raw.name.trim().slice(0, MAX_PROJECT_NAME)
        : "";
    if (!name) {
      return "Give the project a name";
    }
    fields.name = name;
  }
  if ("origins" in raw) {
    fields.origins = cleanOrigins(raw.origins);
  }
  if ("kitId" in raw) {
    fields.kitId =
      typeof raw.kitId === "string" && UUID.test(raw.kitId) ? raw.kitId : null;
  }
  if ("framer" in raw) {
    fields.framer = raw.framer === true;
  }
  return fields;
};

export const createProject = async (fields: ProjectFields) => {
  const [row] = await getDb()
    .insert(feedbackProjects)
    .values({
      framer: fields.framer ?? true,
      key: newProjectKey((n) => randomBytes(n)),
      kitId: fields.kitId ?? null,
      name: fields.name ?? "Website",
      origins: fields.origins ?? [],
    })
    .returning({ id: feedbackProjects.id });
  return row?.id ?? null;
};

export const updateProject = async (id: string, fields: ProjectFields) => {
  if (Object.keys(fields).length === 0) {
    return;
  }
  await getDb()
    .update(feedbackProjects)
    .set(fields)
    .where(eq(feedbackProjects.id, id));
};

/** A new key: every snippet with the old one stops working. */
export const rotateProjectKey = async (id: string) => {
  await getDb()
    .update(feedbackProjects)
    .set({ key: newProjectKey((n) => randomBytes(n)) })
    .where(eq(feedbackProjects.id, id));
};

/** Deletes the project and all its feedback (the comments cascade). */
export const deleteProject = async (id: string) => {
  await getDb().delete(feedbackProjects).where(eq(feedbackProjects.id, id));
};
