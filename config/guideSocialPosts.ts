import {
  SOCIAL_PREVIEW_OPTIONS,
  type SocialPreviewId,
} from "./socialPreview.js";

/** Every platform the Social Preview can draw, as "Instagram · Story / Reel". */
export type GuidePlatform = Exclude<SocialPreviewId, "artwork">;

export const GUIDE_PLATFORMS = Object.fromEntries(
  SOCIAL_PREVIEW_OPTIONS.map((o) => [o.id, `${o.group} · ${o.label}`])
) as Record<GuidePlatform, string>;
export interface GuidePost {
  boardId: string;
  frameId: string;
  platform: GuidePlatform;
}

const ID = /^[\w-]{1,100}$/;
export const postKey = (post: GuidePost) =>
  [post.boardId, post.frameId, post.platform].join(":");

export function cleanGuidePosts(value: unknown): GuidePost[] {
  const posts = new Map<string, GuidePost>();
  for (const item of Array.isArray(value) ? value : []) {
    if (!item || typeof item !== "object") {
      continue;
    }
    const { boardId, frameId, platform } = item;
    if (
      typeof boardId !== "string" ||
      !ID.test(boardId) ||
      typeof frameId !== "string" ||
      !ID.test(frameId) ||
      typeof platform !== "string" ||
      !Object.hasOwn(GUIDE_PLATFORMS, platform)
    ) {
      continue;
    }
    const post = { boardId, frameId, platform: platform as GuidePlatform };
    posts.set(postKey(post), post);
  }
  return [...posts.values()];
}
