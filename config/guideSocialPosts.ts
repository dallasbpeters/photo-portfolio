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
  /**
   * The post's words: the caption, or the title on YouTube and Pinterest.
   * Absent until typed: the post shows the headline in its graphic.
   */
  caption?: string;
  frameId: string;
  platform: GuidePlatform;
}

/** Instagram's caption limit, the longest of the platforms shown. */
export const MAX_CAPTION = 2200;

const ID = /^[\w-]{1,100}$/;
export const postKey = (post: GuidePost) =>
  [post.boardId, post.frameId, post.platform].join(":");

export function cleanGuidePosts(value: unknown): GuidePost[] {
  const posts = new Map<string, GuidePost>();
  for (const item of Array.isArray(value) ? value : []) {
    if (!item || typeof item !== "object") {
      continue;
    }
    const { boardId, caption, frameId, platform } = item;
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
    const words =
      typeof caption === "string" ? caption.trim().slice(0, MAX_CAPTION) : "";
    const post: GuidePost = {
      boardId,
      frameId,
      platform: platform as GuidePlatform,
      ...(words ? { caption: words } : {}),
    };
    posts.set(postKey(post), post);
  }
  return [...posts.values()];
}
