/**
 * A live app shown inside a review: the address of a deployed demo, framed
 * on the page beside the written review and in the editor while it is set.
 *
 * Kept on the review document (jsonb), so adding it needs no migration.
 */

export interface ReviewApp {
  /** How tall the frame is drawn; absent for the default. */
  height?: ReviewAppHeight;
  /** What the frame is called to a screen reader and in the heading. */
  title?: string;
  /** https, or http on localhost while developing. */
  url: string;
}

/** The heights a frame may be drawn at, in CSS pixels. */
export const REVIEW_APP_HEIGHTS = [600, 800, 1000] as const;
export type ReviewAppHeight = (typeof REVIEW_APP_HEIGHTS)[number];

export const DEFAULT_REVIEW_APP_TITLE = "Interactive app";
const MAX_APP_URL = 2048;
const MAX_APP_TITLE = 120;

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1"]);

/** The address when it is safe to frame, or null. */
export const cleanAppUrl = (value: unknown): string | null => {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > MAX_APP_URL) {
    return null;
  }
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }
  const secure = url.protocol === "https:";
  const local = url.protocol === "http:" && LOCAL_HOSTS.has(url.hostname);
  if (!(secure || local) || url.username || url.password) {
    return null;
  }
  return url.href;
};

/** The app from the request or the database, or undefined when unusable. */
export const cleanReviewApp = (value: unknown): ReviewApp | undefined => {
  if (!value || typeof value !== "object") {
    return;
  }
  const raw = value as Partial<Record<keyof ReviewApp, unknown>>;
  const url = cleanAppUrl(raw.url);
  if (!url) {
    return;
  }
  const title =
    typeof raw.title === "string"
      ? raw.title.trim().slice(0, MAX_APP_TITLE)
      : "";
  const height = REVIEW_APP_HEIGHTS.find((h) => h === raw.height);
  return {
    ...(height ? { height } : {}),
    ...(title ? { title } : {}),
    url,
  };
};

/**
 * The Pretext review was given its app before reviews could hold one. It
 * keeps that app until its document names one of its own.
 */
const LEGACY_APPS: Record<string, Record<string, ReviewApp>> = {
  "dallas-images": {
    pretext: {
      title: "Pretext interactive study workspace",
      url: "https://pretext-review-app.vercel.app",
    },
  },
};

/** Deployed demo apps that can be picked by name in the editor. */
export const KNOWN_APPS: readonly ReviewApp[] = [
  LEGACY_APPS["dallas-images"].pretext,
];

export interface ReviewAppChoice {
  label: string;
  title?: string;
  url: string;
}

/**
 * The sites a review can embed without typing: the known demo apps, then
 * each site the review's screens were captured from, once per address.
 */
export const reviewAppChoices = (
  sourceUrls: readonly string[]
): ReviewAppChoice[] => {
  const seen = new Set<string>();
  const choices: ReviewAppChoice[] = [];
  const add = (choice: ReviewAppChoice) => {
    if (!seen.has(choice.url)) {
      seen.add(choice.url);
      choices.push(choice);
    }
  };
  for (const app of KNOWN_APPS) {
    add({ label: app.title ?? app.url, title: app.title, url: app.url });
  }
  for (const source of sourceUrls) {
    const url = cleanAppUrl(source);
    if (url) {
      const { host, pathname } = new URL(url);
      add({ label: pathname === "/" ? host : `${host}${pathname}`, url });
    }
  }
  return choices;
};

/** The app a review shows, if any: its own, else the one it was given. */
export const reviewAppOf = (
  review: { doc: { app?: ReviewApp }; slug: string },
  siteKey: string
): ReviewApp | undefined =>
  review.doc.app ?? LEGACY_APPS[siteKey]?.[review.slug];
