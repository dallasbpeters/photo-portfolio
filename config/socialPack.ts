import { cleanSocialBrand, type SocialBrand } from "./socialPreview.ts";
import { SOCIAL_SIZES } from "./socialSizes.ts";

/**
 * A social pack as it is stored and sent: one design at every platform size,
 * opened by a client from a link (app/spa-pages/SocialPackPage.tsx). Shared by
 * the editor that makes it, the API that stores it, and the page that shows
 * it, so all three agree on what a pack is.
 */

export interface PackFile {
  group: string;
  h: number;
  label: string;
  /** "instagram/post-square-1080x1080.png": the name inside the zip. */
  name: string;
  sizeId: string;
  url: string;
  w: number;
}

export interface SocialPack {
  brand: SocialBrand | null;
  createdAt: string;
  files: PackFile[];
  note: string;
  title: string;
  token: string;
  zipUrl: string | null;
}

/** What the owner sees in the list of a board's packs. */
export interface PackSummary {
  count: number;
  createdAt: string;
  revoked: boolean;
  title: string;
  token: string;
}

export const MAX_PACK_TITLE = 120;
export const MAX_PACK_NOTE = 2000;
/** Every social size, with room to spare. */
export const MAX_PACK_FILES = 80;

const TOKEN = /^[A-Za-z0-9_-]{16,64}$/;
const PUBLIC_BLOB =
  /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\//i;
const FILE_NAME = /^[a-z0-9-]+\/[a-z0-9-]+\.png$/;

export const isPackToken = (v: unknown): v is string =>
  typeof v === "string" && TOKEN.test(v);

/** A picture in the site's own public blob store, nowhere else. */
export const isPackFileUrl = (v: unknown): v is string =>
  typeof v === "string" && v.length <= 2000 && PUBLIC_BLOB.test(v);

const text = (v: unknown, max: number): string =>
  typeof v === "string" ? v.trim().slice(0, max) : "";

/**
 * The files as sent by the editor, kept only where the size is a real one
 * and the picture is in our store. Size facts come from SOCIAL_SIZES, not
 * from the request, so a pack cannot claim a size it is not.
 */
export const cleanPackFiles = (v: unknown): PackFile[] => {
  if (!Array.isArray(v)) {
    return [];
  }
  const seen = new Set<string>();
  const out: PackFile[] = [];
  for (const raw of v.slice(0, MAX_PACK_FILES)) {
    const entry = (raw ?? {}) as Record<string, unknown>;
    const size = SOCIAL_SIZES.find((s) => s.id === entry.sizeId);
    const name = text(entry.name, 200);
    if (
      !(size && isPackFileUrl(entry.url) && FILE_NAME.test(name)) ||
      seen.has(size.id)
    ) {
      continue;
    }
    seen.add(size.id);
    out.push({
      group: size.group,
      h: size.h,
      label: size.label,
      name,
      sizeId: size.id,
      url: entry.url,
      w: size.w,
    });
  }
  return out;
};

export const cleanPackTitle = (v: unknown): string =>
  text(v, MAX_PACK_TITLE) || "Social pack";

export const cleanPackNote = (v: unknown): string => text(v, MAX_PACK_NOTE);

export const cleanPackBrand = cleanSocialBrand;

/** The platforms in a pack, in the order SOCIAL_SIZES lists them. */
export const packGroups = (files: PackFile[]): string[] => [
  ...new Set(
    SOCIAL_SIZES.map((s) => s.group).filter((g) =>
      files.some((f) => f.group === g)
    )
  ),
];
