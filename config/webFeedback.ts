import { PIN_KINDS, type PinKind } from "./pinKinds.ts";
import { PIN_LABELS } from "./review.ts";

/**
 * Client feedback from other websites: what the widget sends, what it gets
 * back, and the checks both sides share (docs/plans/web-feedback.md).
 *
 * The widget (widget/feedback) runs on a client's site and talks to
 * /api/collections?feedback=<op>; the admin reads and answers it on the
 * Comments page. The rows live in asset_comments (db/feedbackSchema.ts).
 */

export const FEEDBACK_KINDS: readonly PinKind[] = PIN_KINDS;
export const FEEDBACK_LABELS: Record<PinKind, string> = PIN_LABELS;

export const MAX_FEEDBACK_BODY = 4000;
export const MAX_FEEDBACK_TITLE = 200;
export const MAX_SELECTOR = 600;
export const MAX_PROJECT_NAME = 120;
export const MAX_ORIGINS = 20;
/** A screenshot as a data URL: a cropped JPEG is far under this. */
export const MAX_SCREENSHOT_CHARS = 3_000_000;

/** What re-finds a pin when the element is gone, and what the client saw. */
export interface FeedbackView {
  /** The box they drew, as shares of the element (0 to 1); none for a click. */
  box?: { h: number; w: number };
  /** The pin as a share of the page's width, and in pixels from its top. */
  docX: number;
  docY: number;
  /** The window they looked through. */
  height: number;
  scrollY: number;
  width: number;
}

/** One comment as the widget and the admin read it. */
export interface FeedbackComment {
  author: string;
  body: string;
  createdAt: string;
  id: string;
  kind: PinKind | null;
  /** Theirs (or the admin's view): they may resolve it. */
  mine: boolean;
  pageTitle: string | null;
  parentId: string | null;
  projectId: string | null;
  resolved: boolean;
  screenshotUrl: string | null;
  selector: string | null;
  url: string;
  view: FeedbackView | null;
  x: number | null;
  y: number | null;
}

/** A first comment and its replies, oldest reply first. */
export interface FeedbackThread extends FeedbackComment {
  replies: FeedbackComment[];
}

/** Who the widget is signed in as. */
export interface FeedbackUser {
  email: string;
  name: string;
  role: "admin" | "member";
}

/** The widget's look, from the site's own settings. */
export interface FeedbackTheme {
  accent: string;
  background: string;
  font: { css: string | null; stack: string };
  foreground: string;
  pinColors: Record<PinKind, string>;
}

export interface FeedbackConfig {
  /** The kinds a comment can be, in order, with their names. */
  kinds: { id: PinKind; label: string }[];
  project: { name: string };
  theme: FeedbackTheme;
}

export const feedbackKindList = (): FeedbackConfig["kinds"] =>
  FEEDBACK_KINDS.map((id) => ({ id, label: FEEDBACK_LABELS[id] }));

/** A new comment or reply, as the widget sends it. */
export interface FeedbackDraft {
  body: string;
  kind: PinKind | null;
  pageTitle: string | null;
  parentId: string | null;
  /** A data URL, uploaded by the server; replies have none. */
  screenshot: string | null;
  selector: string | null;
  url: string;
  view: FeedbackView | null;
  x: number | null;
  y: number | null;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const share = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1 ? v : null;

const count = (v: unknown, max = 1_000_000): number | null =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= max
    ? Math.round(v)
    : null;

const text = (v: unknown, max: number): string | null => {
  if (typeof v !== "string") {
    return null;
  }
  const trimmed = v.trim();
  return trimmed ? trimmed.slice(0, max) : null;
};

const kindOf = (v: unknown): PinKind | null =>
  typeof v === "string" && (FEEDBACK_KINDS as readonly string[]).includes(v)
    ? (v as PinKind)
    : null;

const ID = /^[0-9a-f-]{36}$/i;
const TRAILING_SLASHES = /\/+$/;
const LIST_GAPS = /[\s,]+/;
const GENERATOR_FIRST =
  /<meta[^>]+name=["']generator["'][^>]+content=["']Framer/i;
const CONTENT_FIRST =
  /<meta[^>]+content=["']Framer[^"']*["'][^>]+name=["']generator["']/i;
const SCREENSHOT = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

/** A page's address with no query or hash: one page, however it was reached. */
export const pageKey = (raw: unknown): string | null => {
  if (typeof raw !== "string") {
    return null;
  }
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      return null;
    }
    const path = url.pathname.replace(TRAILING_SLASHES, "") || "/";
    return `${url.origin}${path}`;
  } catch {
    return null;
  }
};

export const cleanView = (raw: unknown): FeedbackView | null => {
  if (!isRecord(raw)) {
    return null;
  }
  const docX = share(raw.docX);
  const docY = count(raw.docY);
  const width = count(raw.width, 20_000);
  const height = count(raw.height, 20_000);
  const scrollY = count(raw.scrollY);
  if (
    docX === null ||
    docY === null ||
    width === null ||
    height === null ||
    scrollY === null
  ) {
    return null;
  }
  const view: FeedbackView = { docX, docY, height, scrollY, width };
  if (isRecord(raw.box)) {
    const w = share(raw.box.w);
    const h = share(raw.box.h);
    if (w !== null && h !== null && w > 0 && h > 0) {
      view.box = { h, w };
    }
  }
  return view;
};

/** A comment the widget sent, checked; a string says what is wrong. */
export const cleanDraft = (raw: unknown): FeedbackDraft | string => {
  if (!isRecord(raw)) {
    return "Nothing to send";
  }
  const body = text(raw.body, MAX_FEEDBACK_BODY);
  if (!body) {
    return "Write a comment first";
  }
  const url = pageKey(raw.url);
  if (!url) {
    return "That page address isn't valid";
  }
  const parentId =
    typeof raw.parentId === "string" && ID.test(raw.parentId)
      ? raw.parentId
      : null;
  if (parentId) {
    return {
      body,
      kind: null,
      pageTitle: null,
      parentId,
      screenshot: null,
      selector: null,
      url,
      view: null,
      x: null,
      y: null,
    };
  }
  const screenshot =
    typeof raw.screenshot === "string" &&
    raw.screenshot.length <= MAX_SCREENSHOT_CHARS &&
    SCREENSHOT.test(raw.screenshot)
      ? raw.screenshot
      : null;
  return {
    body,
    kind: kindOf(raw.kind) ?? "suggestion",
    pageTitle: text(raw.pageTitle, MAX_FEEDBACK_TITLE),
    parentId: null,
    screenshot,
    selector: text(raw.selector, MAX_SELECTOR),
    url,
    view: cleanView(raw.view),
    x: share(raw.x),
    y: share(raw.y),
  };
};

/** An address as an origin (scheme, host, port), or null. */
export const originOf = (raw: unknown): string | null => {
  if (typeof raw !== "string" || !raw.trim()) {
    return null;
  }
  const value = raw.trim();
  try {
    const url = new URL(value.includes("://") ? value : `https://${value}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      return null;
    }
    return url.origin;
  } catch {
    return null;
  }
};

/** A list of addresses as origins, without repeats, at most MAX_ORIGINS. */
export const cleanOrigins = (raw: unknown): string[] => {
  let list: unknown[] = [];
  if (Array.isArray(raw)) {
    list = raw;
  } else if (typeof raw === "string") {
    list = raw.split(LIST_GAPS);
  }
  const seen = new Set<string>();
  for (const item of list) {
    const origin = originOf(item);
    if (origin) {
      seen.add(origin);
    }
  }
  return [...seen].slice(0, MAX_ORIGINS);
};

/** Framer's own hosts: its published sites and its editor's preview. */
const FRAMER_HOST =
  /\.(framer\.app|framer\.website|framer\.ai|framercanvas\.com)$/i;

export const isFramerHost = (origin: string): boolean => {
  try {
    const url = new URL(origin);
    return url.protocol === "https:" && FRAMER_HOST.test(url.hostname);
  } catch {
    return false;
  }
};

/** Whether a page's HTML says Framer made it (its generator tag). */
export const isFramerPage = (html: string): boolean =>
  GENERATOR_FIRST.test(html) || CONTENT_FIRST.test(html);

/** A new project's public key: "fb_" and 24 random letters and digits. */
export const newProjectKey = (random: (n: number) => Uint8Array): string => {
  const abc = "abcdefghijklmnopqrstuvwxyz0123456789";
  const bytes = random(24);
  let key = "fb_";
  for (const b of bytes) {
    key += abc[b % abc.length];
  }
  return key;
};

const KEY = /^fb_[a-z0-9]{24}$/;
export const isProjectKey = (v: unknown): v is string =>
  typeof v === "string" && KEY.test(v);
