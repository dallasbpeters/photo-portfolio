/**
 * A client gallery as it is stored and sent: one collection shared with a
 * client as a private link (/gallery/<token>). Shared by the admin that makes
 * the link, the API that serves it (api/_lib/galleries.ts) and the page the
 * client opens (app/spa-pages/GalleryPage.tsx), so all three agree on its shape.
 */

export const MAX_GALLERY_TITLE = 120;
export const MAX_GALLERY_MESSAGE = 1000;
export const MAX_CLIENT_NOTE = 2000;
export const MAX_CLIENT_NAME = 120;
/** More than any package sells; a bound so a typo can't store a huge number. */
export const MAX_PICK_LIMIT = 1000;

export interface GalleryItem {
  alt: string | null;
  height: number | null;
  id: string;
  kind: "image" | "video";
  title: string | null;
  url: string;
  width: number | null;
}

/** What the client's page receives once the link opens. */
export interface Gallery {
  allowDownloads: boolean;
  clientName: string | null;
  expiresAt: string | null;
  items: GalleryItem[];
  message: string;
  pickLimit: number | null;
  picks: string[];
  submittedAt: string | null;
  title: string;
}

/** A locked link answers with only its title until the password is given. */
export interface GalleryLocked {
  locked: true;
  title: string;
}

/** One link as the owner sees it in the admin. */
export interface GalleryShare {
  allowDownloads: boolean;
  clientEmail: string | null;
  clientName: string | null;
  clientNote: string | null;
  createdAt: string;
  expiresAt: string | null;
  hasPassword: boolean;
  lastViewedAt: string | null;
  message: string;
  pickLimit: number | null;
  picks: string[];
  revokedAt: string | null;
  submittedAt: string | null;
  title: string;
  token: string;
  viewCount: number;
}

/** What the owner sends to make or change a link. */
export interface GallerySettings {
  allowDownloads?: boolean;
  /** ISO date, or null for a link that never expires. */
  expiresAt?: string | null;
  message?: string;
  /** A string sets it, "" or null removes it, absent keeps it. */
  password?: string | null;
  pickLimit?: number | null;
  title?: string;
}

/** Twenty-two characters of base64url, as a social pack's token. */
const TOKEN = /^[A-Za-z0-9_-]{16,64}$/;

export const isGalleryToken = (value: unknown): value is string =>
  typeof value === "string" && TOKEN.test(value);

const DAY_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const EXTENSION = /\.[a-z0-9]{2,5}$/i;
const ANY_EXTENSION = /\.[^.]+$/;
const UNSAFE_IN_NAME = /[\\/:*?"<>|]+/g;

/** Tab, newline and carriage return are kept; other control characters go. */
const printable = (ch: string): boolean => {
  const code = ch.charCodeAt(0);
  return (
    code === 9 || code === 10 || code === 13 || (code >= 32 && code !== 127)
  );
};

/** Trimmed, control characters out, cut to `max`. */
export const cleanText = (value: unknown, max: number): string =>
  typeof value === "string"
    ? [...value].filter(printable).join("").trim().slice(0, max)
    : "";

/** A whole number from 1 to MAX_PICK_LIMIT, else null (no limit). */
export const cleanPickLimit = (value: unknown): number | null => {
  const n = Number(value);
  return value !== null && value !== "" && Number.isInteger(n) && n > 0
    ? Math.min(n, MAX_PICK_LIMIT)
    : null;
};

/**
 * An expiry date the owner chose, as an ISO string, or null for none.
 *
 * A bare date ("2026-12-31") means the end of that day in UTC, so a link set
 * to expire "on the 31st" still opens on the 31st.
 */
export const cleanExpiry = (value: unknown): string | null => {
  if (typeof value !== "string" || value.trim() === "") {
    return null;
  }
  const raw = value.trim();
  const date = new Date(DAY_ONLY.test(raw) ? `${raw}T23:59:59.999Z` : raw);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
};

/** Whether a link with this expiry has stopped opening at `now`. */
export const isExpired = (
  expiresAt: string | Date | null,
  now: Date = new Date()
): boolean =>
  expiresAt !== null && new Date(expiresAt).getTime() <= now.getTime();

/**
 * The name a file gets in a download: its title when it has one, else the
 * last part of its address, with an extension, unique within `taken`.
 */
export const downloadName = (
  item: Pick<GalleryItem, "title" | "url">,
  taken: Set<string>
): string => {
  const path = (() => {
    try {
      return decodeURIComponent(new URL(item.url).pathname);
    } catch {
      return item.url;
    }
  })();
  const last = path.split("/").pop() ?? "";
  const ext = EXTENSION.exec(last)?.[0] ?? ".jpg";
  const base =
    (item.title ?? last.replace(ANY_EXTENSION, ""))
      .replace(UNSAFE_IN_NAME, "-")
      .trim() || "photo";
  let name = base.toLowerCase().endsWith(ext.toLowerCase())
    ? base
    : `${base}${ext}`;
  for (let n = 2; taken.has(name.toLowerCase()); n += 1) {
    name = `${base} (${n})${ext}`;
  }
  taken.add(name.toLowerCase());
  return name;
};
