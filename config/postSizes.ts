import type { CoverTemplate } from "./coverTemplates.ts";
import { coverTemplate } from "./coverTemplates.ts";
import type { GuidePlatform } from "./guideSocialPosts.ts";

/**
 * Which sizes a kind of post takes (config/socialPreview.ts has the kinds).
 * The first is the one to use when nothing says otherwise.
 */
const SIZES_FOR: Record<GuidePlatform, readonly string[]> = {
  "chatgpt-ad": ["chatgpt-ad"],
  "chatgpt-profile": ["chatgpt-photo"],
  "facebook-cover": ["fb-cover"],
  "facebook-event": ["fb-event-cover"],
  "facebook-post": ["fb-portrait", "fb-square", "fb-link"],
  "google-business-post": ["gbp-post"],
  "google-business-profile": ["gbp-cover", "gbp-logo"],
  "instagram-post": [
    "ig-portrait",
    "ig-square",
    "ig-portrait-grid",
    "ig-landscape",
  ],
  "instagram-story": ["ig-story", "ig-reel-cover"],
  "linkedin-banner": ["li-banner"],
  "linkedin-page": ["li-company-cover"],
  "linkedin-post": ["li-post", "li-square", "li-portrait"],
  "pinterest-pin": ["pin", "pin-square"],
  "tiktok-post": ["tiktok-video"],
  "x-post": ["x-post", "x-square", "x-portrait"],
  "youtube-video": ["yt-thumb"],
};

export const POST_KINDS = Object.keys(SIZES_FOR) as GuidePlatform[];

export const postSizes = (kind: GuidePlatform): CoverTemplate[] =>
  SIZES_FOR[kind].flatMap((id) => coverTemplate(id) ?? []);

/** The kind of post a size is for, where there is one. */
export const postKindOf = (sizeId: string | undefined): GuidePlatform | null =>
  POST_KINDS.find((kind) => SIZES_FOR[kind].includes(sizeId ?? "")) ?? null;

/** The size to start a post at: the cover's own, else the nearest in shape. */
export const postSizeFor = (
  kind: GuidePlatform,
  cover: { height: number; size?: string; width: number }
): CoverTemplate => {
  const sizes = postSizes(kind);
  const own = sizes.find((size) => size.id === cover.size);
  const off = ({ h, w }: CoverTemplate) =>
    Math.abs(Math.log((w * cover.height) / (h * cover.width)));
  return (
    own ?? sizes.reduce((best, size) => (off(size) < off(best) ? size : best))
  );
};
