import type { SocialPreviewId } from "../../../config/socialPreview";

/**
 * Which platform mock-up shows a size "as posted" on a social pack's page,
 * and at what shape. Sizes a mock-up was drawn for (SocialPreview.tsx SPECS)
 * use it as is; the other feed shapes of the same platform use that
 * platform's post with the picture's own proportions. Sizes with no mock-up
 * (profile photos, headers the platform crops several ways) show as the file.
 */
const EXACT: Record<string, SocialPreviewId> = {
  "chatgpt-ad": "chatgpt-ad",
  "chatgpt-cover": "chatgpt-profile",
  "fb-cover": "facebook-cover",
  "fb-event-cover": "facebook-event",
  "fb-portrait": "facebook-post",
  "gbp-cover": "google-business-profile",
  "gbp-post": "google-business-post",
  "ig-portrait": "instagram-post",
  "ig-story": "instagram-story",
  "li-banner": "linkedin-banner",
  "li-company-cover": "linkedin-page",
  "li-post": "linkedin-post",
  pin: "pinterest-pin",
  "tiktok-video": "tiktok-post",
  "x-post": "x-post",
  "yt-thumb": "youtube-video",
};

const FEED: Record<string, SocialPreviewId> = {
  "fb-link": "facebook-post",
  "fb-square": "facebook-post",
  "ig-landscape": "instagram-post",
  "ig-portrait-grid": "instagram-post",
  "ig-reel-cover": "instagram-story",
  "ig-square": "instagram-post",
  "li-portrait": "linkedin-post",
  "li-square": "linkedin-post",
  "pin-square": "pinterest-pin",
  "x-card": "x-post",
  "x-square": "x-post",
};

export const packPreviewFor = (size: {
  h: number;
  sizeId: string;
  w: number;
}): { aspect?: number; platform: SocialPreviewId } | null => {
  const exact = EXACT[size.sizeId];
  if (exact) {
    return { platform: exact };
  }
  const feed = FEED[size.sizeId];
  return feed ? { aspect: size.w / size.h, platform: feed } : null;
};
