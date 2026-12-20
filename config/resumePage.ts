/**
 * A resume kept as a CMS page's content (Pages, Kind: Resume).
 *
 * A page's content is an editor document (`{ type: "doc", content }`), and the
 * pages API only checks that shape. A resume rides along on the same document
 * as its `resume` field, so it needs no new column, no migration and no change
 * to the pages API: the admin opens the resume designer for it, and the public
 * page draws the sheet instead of the article.
 *
 * Everything that sets the look is a theme (config/resumeThemes.ts) plus the
 * settings changed from it, so a resume follows its theme until a setting is
 * changed, and "Reset to theme" is only a matter of dropping the changes.
 */

import { cleanBackdrop, type ResumeBackdrop } from "./resumeBackdrop.js";
import { isHexColor } from "./theme.js";

export type ResumeLayout =
  | "single"
  | "gutter"
  | "sidebar-left"
  | "sidebar-right";
export type ResumeHeader = "left" | "center" | "band";
export type ResumeTitleStyle = "caps" | "rule" | "bar" | "plain";
export type ResumeDateStyle = "right" | "below" | "column";
export type ResumeSkillStyle = "tags" | "list" | "inline";
export type ResumeBullet = "dot" | "dash" | "none";
export type ResumePhoto = "none" | "circle" | "rounded" | "square";
export type ResumePanel = "none" | "glass" | "card";
export type ResumeContactPlace = "header" | "side";
export type ResumePageSize = "letter" | "a4";
export type ResumeSectionKind = "entries" | "skills" | "list" | "text";
export type ResumeColumn = "main" | "side";

/** Every setting a theme sets and a resume may change. */
export interface ResumeStyle {
  accent: string;
  /** What the page is drawn over (config/resumeBackdrop.ts). */
  backdrop: ResumeBackdrop;
  bandFill: string;
  bandInk: string;
  /** Body text size, in points. */
  baseSize: number;
  bodyFont: string;
  bullet: ResumeBullet;
  contactPlace: ResumeContactPlace;
  dateStyle: ResumeDateStyle;
  header: ResumeHeader;
  headingFont: string;
  headingWeight: number;
  ink: string;
  layout: ResumeLayout;
  lineHeight: number;
  /** Page margin, in inches. */
  margin: number;
  muted: string;
  /** The name's size, in points. */
  nameSize: number;
  /** How sections sit on the page: on it, on frosted glass, or on cards. */
  panel: ResumePanel;
  /** How much paper shows through a section's glass or card, 0–100. */
  panelOpacity: number;
  paper: string;
  photo: ResumePhoto;
  /** The photo's width, in inches. */
  photoSize: number;
  /** Corner rounding for panels, tags and the band, in points. */
  radius: number;
  sideFill: string;
  sideInk: string;
  /** The side column's share of the page, in percent. */
  sideWidth: number;
  skillStyle: ResumeSkillStyle;
  /** Space between sections and entries, as a multiple of the theme's. */
  spacing: number;
  titleStyle: ResumeTitleStyle;
}

export interface ResumeItem {
  /** Lines; in an entry each is a bullet, in skills they are split on commas. */
  detail: string;
  end: string;
  id: string;
  org: string;
  place: string;
  start: string;
  title: string;
}

export interface ResumeSection {
  column: ResumeColumn;
  hidden: boolean;
  id: string;
  items: ResumeItem[];
  kind: ResumeSectionKind;
  text: string;
  title: string;
}

export interface ResumeLink {
  id: string;
  label: string;
  url: string;
}

export interface ResumeData {
  email: string;
  headline: string;
  links: ResumeLink[];
  location: string;
  name: string;
  phone: string;
  photoUrl: string;
  sections: ResumeSection[];
  website: string;
}

export interface ResumeDoc {
  data: ResumeData;
  page: ResumePageSize;
  /** Settings changed from the theme; anything absent follows the theme. */
  style: Partial<ResumeStyle>;
  theme: string;
  version: 1;
}

/** The page sizes, in inches. */
export const PAGE_SIZES: Record<
  ResumePageSize,
  { css: string; height: number; label: string; width: number }
> = {
  a4: { css: "A4", height: 11.69, label: "A4", width: 8.27 },
  letter: { css: "letter", height: 11, label: "US Letter", width: 8.5 },
};

export const MAX_SECTIONS = 24;
export const MAX_ITEMS = 40;
export const MAX_LINKS = 8;
const MAX_TEXT = 4000;
const MAX_LINE = 300;

/** Numeric settings with their limits, shared by the sliders and the clamp. */
export const STYLE_RANGES = {
  baseSize: { max: 13, min: 7.5, step: 0.5 },
  headingWeight: { max: 900, min: 300, step: 100 },
  lineHeight: { max: 1.9, min: 1.05, step: 0.05 },
  margin: { max: 1.25, min: 0.3, step: 0.05 },
  nameSize: { max: 96, min: 16, step: 1 },
  panelOpacity: { max: 100, min: 0, step: 5 },
  photoSize: { max: 2.2, min: 0.5, step: 0.05 },
  radius: { max: 28, min: 0, step: 1 },
  sideWidth: { max: 45, min: 20, step: 1 },
  spacing: { max: 1.8, min: 0.5, step: 0.05 },
} as const satisfies Partial<
  Record<keyof ResumeStyle, { max: number; min: number; step: number }>
>;

/** Choice settings with the values each may take. */
export const STYLE_CHOICES = {
  bullet: ["dot", "dash", "none"],
  contactPlace: ["header", "side"],
  dateStyle: ["right", "below", "column"],
  header: ["left", "center", "band"],
  layout: ["single", "gutter", "sidebar-left", "sidebar-right"],
  panel: ["none", "glass", "card"],
  photo: ["none", "circle", "rounded", "square"],
  skillStyle: ["tags", "list", "inline"],
  titleStyle: ["caps", "rule", "bar", "plain"],
} as const satisfies Partial<Record<keyof ResumeStyle, readonly string[]>>;

export const STYLE_COLORS = [
  "accent",
  "ink",
  "muted",
  "paper",
  "sideFill",
  "sideInk",
  "bandFill",
  "bandInk",
] as const satisfies readonly (keyof ResumeStyle)[];

export const STYLE_FONTS = [
  "headingFont",
  "bodyFont",
] as const satisfies readonly (keyof ResumeStyle)[];

/** A short id, unique enough within one resume. */
export const newId = (): string =>
  Math.random().toString(36).slice(2, 10) || "item";

const text = (value: unknown, max = MAX_LINE): string =>
  typeof value === "string" ? value.slice(0, max) : "";

const oneOf = <T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback: T
): T => (allowed.includes(value as T) ? (value as T) : fallback);

const idOf = (value: unknown): string =>
  typeof value === "string" && value ? value.slice(0, 40) : newId();

export const blankItem = (over: Partial<ResumeItem> = {}): ResumeItem => ({
  detail: "",
  end: "",
  id: newId(),
  org: "",
  place: "",
  start: "",
  title: "",
  ...over,
});

const cleanItem = (raw: unknown): ResumeItem => {
  const item = (raw ?? {}) as Record<string, unknown>;
  return {
    detail: text(item.detail, MAX_TEXT),
    end: text(item.end),
    id: idOf(item.id),
    org: text(item.org),
    place: text(item.place),
    start: text(item.start),
    title: text(item.title),
  };
};

const SECTION_KINDS: readonly ResumeSectionKind[] = [
  "entries",
  "skills",
  "list",
  "text",
];

const cleanSection = (raw: unknown): ResumeSection => {
  const section = (raw ?? {}) as Record<string, unknown>;
  const items = Array.isArray(section.items) ? section.items : [];
  return {
    column: oneOf(section.column, ["main", "side"] as const, "main"),
    hidden: section.hidden === true,
    id: idOf(section.id),
    items: items.slice(0, MAX_ITEMS).map(cleanItem),
    kind: oneOf(section.kind, SECTION_KINDS, "entries"),
    text: text(section.text, MAX_TEXT),
    title: text(section.title, 80),
  };
};

const cleanLink = (raw: unknown): ResumeLink => {
  const link = (raw ?? {}) as Record<string, unknown>;
  return {
    id: idOf(link.id),
    label: text(link.label, 60),
    url: text(link.url),
  };
};

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

/**
 * Keeps only settings a resume may hold, each within its range: a hand-edited
 * or older document can't put the sheet into a state no control can reach.
 */
export const cleanStyle = (raw: unknown): Partial<ResumeStyle> => {
  const source = (raw ?? {}) as Record<string, unknown>;
  const style: Record<string, unknown> = {};
  for (const [key, range] of Object.entries(STYLE_RANGES)) {
    const value = Number(source[key]);
    if (source[key] !== undefined && Number.isFinite(value)) {
      style[key] = clamp(value, range.min, range.max);
    }
  }
  for (const [key, allowed] of Object.entries(STYLE_CHOICES)) {
    if ((allowed as readonly string[]).includes(source[key] as string)) {
      style[key] = source[key];
    }
  }
  for (const key of STYLE_COLORS) {
    if (isHexColor(source[key])) {
      style[key] = source[key];
    }
  }
  for (const key of STYLE_FONTS) {
    if (typeof source[key] === "string" && source[key]) {
      style[key] = (source[key] as string).slice(0, 120);
    }
  }
  if (source.backdrop && typeof source.backdrop === "object") {
    style.backdrop = cleanBackdrop(source.backdrop);
  }
  return style as Partial<ResumeStyle>;
};

export const cleanResume = (
  raw: unknown,
  themeIds: readonly string[]
): ResumeDoc => {
  const doc = (raw ?? {}) as Record<string, unknown>;
  const data = (doc.data ?? {}) as Record<string, unknown>;
  const sections = Array.isArray(data.sections) ? data.sections : [];
  const links = Array.isArray(data.links) ? data.links : [];
  return {
    data: {
      email: text(data.email),
      headline: text(data.headline),
      links: links.slice(0, MAX_LINKS).map(cleanLink),
      location: text(data.location),
      name: text(data.name, 120),
      phone: text(data.phone),
      photoUrl: text(data.photoUrl, 2000),
      sections: sections.slice(0, MAX_SECTIONS).map(cleanSection),
      website: text(data.website),
    },
    page: oneOf(doc.page, ["letter", "a4"] as const, "letter"),
    style: cleanStyle(doc.style),
    theme: oneOf(doc.theme, themeIds, themeIds[0] ?? "classic"),
    version: 1,
  };
};

/** The resume a page holds, if it holds one. */
export const resumeOfContent = (content: unknown): unknown =>
  typeof content === "object" && content !== null
    ? (content as { resume?: unknown }).resume
    : undefined;

export const isResumeContent = (content: unknown): boolean => {
  const resume = resumeOfContent(content);
  return typeof resume === "object" && resume !== null;
};

/** A page's content holding a resume: an empty article plus the resume. */
export const resumeContent = (resume: ResumeDoc) => ({
  content: [],
  resume,
  type: "doc",
});

const BULLET_MARK = /^\s*[-•*]\s*/;
const SKILL_SPLIT = /[,\n]/;

/** Lines of a text field, blank ones dropped. */
export const linesOf = (value: string): string[] =>
  value
    .split("\n")
    .map((line) => line.replace(BULLET_MARK, "").trim())
    .filter(Boolean);

/** A skills line as its separate skills. */
export const skillsOf = (value: string): string[] =>
  value
    .split(SKILL_SPLIT)
    .map((skill) => skill.trim())
    .filter(Boolean);

/** "2021 – Now", "2021", or "" when neither end is given. */
export const dateRange = (start: string, end: string): string =>
  [start.trim(), end.trim()].filter(Boolean).join(" – ");
