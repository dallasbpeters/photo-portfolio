import { cleanPostShots, type PostShot } from "./postShots.js";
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
  /**
   * A video post's shots, in order (config/postShots.ts). Only on a video
   * platform.
   */
  shots?: PostShot[];
  /**
   * A video post's sound track: the address of one of its brand kit's
   * tracks (config/kitSound.ts). Only on a video platform.
   */
  sound?: string;
}

/** The platforms a post goes out on as a video, with a sound track. */
export const VIDEO_PLATFORMS: readonly GuidePlatform[] = [
  "instagram-story",
  "tiktok-post",
];

export const isVideoPlatform = (platform: GuidePlatform): boolean =>
  VIDEO_PLATFORMS.includes(platform);

const HTTPS = /^https:\/\/\S{1,2000}$/;

/** A sound address as stored: an https link, or none. */
export const cleanSound = (value: unknown): string | undefined =>
  typeof value === "string" && HTTPS.test(value.trim())
    ? value.trim()
    : undefined;

/** Instagram's caption limit, the longest of the platforms shown. */
export const MAX_CAPTION = 2200;

const ID = /^[\w-]{1,100}$/;
export const postKey = (post: GuidePost) =>
  [post.boardId, post.frameId, post.platform].join(":");

/** A video post's track and shots, cleaned; nothing on a picture platform. */
const videoParts = (
  platform: GuidePlatform,
  sound: unknown,
  shots: unknown
): Pick<GuidePost, "shots" | "sound"> => {
  if (!isVideoPlatform(platform)) {
    return {};
  }
  const track = cleanSound(sound);
  const cuts = cleanPostShots(shots);
  return {
    ...(cuts.length > 0 ? { shots: cuts } : {}),
    ...(track ? { sound: track } : {}),
  };
};

export function cleanGuidePosts(value: unknown): GuidePost[] {
  const posts = new Map<string, GuidePost>();
  for (const item of Array.isArray(value) ? value : []) {
    if (!item || typeof item !== "object") {
      continue;
    }
    const { boardId, caption, frameId, platform, shots, sound } = item;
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
      ...videoParts(platform as GuidePlatform, sound, shots),
    };
    posts.set(postKey(post), post);
  }
  return [...posts.values()];
}

/** The list with one post replaced, by its key; a duplicate of another merges. */
export const withPost = (
  posts: GuidePost[],
  was: GuidePost,
  next: GuidePost
): GuidePost[] => {
  const from = postKey(was);
  const to = postKey(next);
  const kept = posts.filter((p) => postKey(p) !== from && postKey(p) !== to);
  const at = posts.findIndex((p) => postKey(p) === from);
  const clean: GuidePost = {
    boardId: next.boardId,
    frameId: next.frameId,
    platform: next.platform,
    ...(next.caption?.trim()
      ? { caption: next.caption.trim().slice(0, MAX_CAPTION) }
      : {}),
    ...videoParts(next.platform, next.sound, next.shots),
  };
  const place = Math.max(0, Math.min(at < 0 ? kept.length : at, kept.length));
  return [...kept.slice(0, place), clean, ...kept.slice(place)];
};
