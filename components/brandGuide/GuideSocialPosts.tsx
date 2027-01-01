import { useEffect, useState } from "react";
import useSWR from "swr";
import { exportWidthFor } from "../../boards/creative/exportPng";
import { renderFrameAt } from "../../boards/io/frameRender";
import { frameKeyOf } from "../../boards/io/frameRenderKey";
import { PageDesignView } from "../../boards/pages/PageDesignView";
import {
  SocialPreview,
  socialMockWidth,
} from "../../boards/studio/SocialPreview";
import {
  SavedSocialBrand,
  socialBrandFor,
} from "../../boards/studio/socialBrand";
import { SocialCopy } from "../../boards/studio/socialCopy";
import {
  GUIDE_PLATFORMS,
  type GuidePost,
  postKey,
  shownPosts,
} from "../../config/guideSocialPosts";
import { pageDesignOf } from "../../config/pageDesign";
import type { BrandKit } from "../../services/brandKitService";
import { readPostBoard } from "../../services/socialPostService";
import type { BoardItem } from "../../types";
import { PageLoader } from "../ui/PageLoader";
import { GuideReel } from "./GuideReel";
import { headlineOf } from "./postCopy";
import "./GuideSocialPosts.css";

/**
 * How wide a full-width band shows in the guide, in screen pixels: about
 * 1800 CSS px on a 2x screen. A frame placed in a band is drawn to that, so
 * it stays sharp however small its own size is.
 */
export const GUIDE_BAND_WIDTH = 3600;
/** The longest side a frame is drawn at, so a tall page stays quick to draw. */
const GUIDE_SIDE = 4800;

/**
 * Twice the frame's size, or enough to fill `shownAt` screen pixels if that
 * is more, and no more than GUIDE_SIDE on its long side. Twice its size alone
 * went soft on full-width bands: a frame 851 px across came out 1702 px wide
 * for a 1786 px band at 2x.
 */
export const guideDensity = (frame: BoardItem, shownAt = 0): number => {
  const base = exportWidthFor(frame);
  const longest = base * Math.max(1, frame.height / Math.max(frame.width, 1));
  const fill = Math.max(2, shownAt / Math.max(base, 1));
  return Math.max(1, Math.min(fill, GUIDE_SIDE / Math.max(longest, 1)));
};

export function FramePicture({
  frame,
  items,
  boardId,
  shownAt = 0,
}: {
  frame: BoardItem;
  items: BoardItem[];
  boardId: string;
  /** The widest it shows, in screen pixels (GUIDE_BAND_WIDTH for a band). */
  shownAt?: number;
}) {
  // Drawn here, sharp: the copy stored for a run is capped at 2048 wide and
  // drawn at the frame's own size, so it went soft across a guide's width.
  const { data: blob, error } = useSWR(
    [
      "guide-frame-picture",
      boardId,
      frame.id,
      frameKeyOf(frame, items),
      shownAt,
    ],
    () => renderFrameAt(frame, items, guideDensity(frame, shownAt)),
    { revalidateOnFocus: false, revalidateOnReconnect: false }
  );
  const [local, setLocal] = useState("");
  useEffect(() => {
    if (!blob) {
      setLocal("");
      return;
    }
    const url = URL.createObjectURL(blob);
    setLocal(url);
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  const url = local;
  if (url) {
    return (
      <img
        alt={frame.body || "Frame artwork"}
        height={frame.height}
        src={url}
        width={frame.width}
      />
    );
  }
  return (
    <p role="status">
      {error ? (
        "Couldn’t render this frame."
      ) : (
        <PageLoader label="Loading frame" size={20} />
      )}
    </p>
  );
}

/**
 * The post's title: its platform, then the frame's name. A frame made for a
 * platform is already named after it ("LinkedIn · Profile banner ·
 * 1584×396"), so that name alone, not the platform twice.
 */
export const postTitle = (platform: string, frameName?: string | null) => {
  const name = frameName?.trim() ?? "";
  if (!name) {
    return platform;
  }
  return name.toLowerCase().startsWith(platform.toLowerCase())
    ? name
    : `${platform} · ${name}`;
};

export function SocialPost({ post }: { post: GuidePost }) {
  const { data: board, error } = useSWR(
    ["guide-social-board", post.boardId],
    () => readPostBoard(post.boardId),
    { refreshInterval: 5000 }
  );
  const items = board?.items ?? [];
  const frame = items.find((i) => i.id === post.frameId && i.kind === "frame");
  const page = pageDesignOf(frame?.config ?? null);
  const platform = GUIDE_PLATFORMS[post.platform];
  const headline = headlineOf(frame, items);
  return (
    <figure className="guide-social__post">
      <figcaption className="guide-subhead">
        {postTitle(platform, frame?.body)}
      </figcaption>
      {frame ? (
        <SocialCopy.Provider value={post.caption || headline}>
          <SocialPreview
            mediaAspectRatio={frame.width / frame.height}
            platform={post.platform}
          >
            {page ? (
              <PageDesignView fitToBounds page={page} />
            ) : (
              <FramePicture
                boardId={post.boardId}
                frame={frame}
                items={items}
              />
            )}
          </SocialPreview>
        </SocialCopy.Provider>
      ) : (
        <p role="status">
          {error || board ? (
            "Source frame unavailable."
          ) : (
            <PageLoader label="Loading frame" size={20} />
          )}
        </p>
      )}
    </figure>
  );
}

/**
 * Each post as wide as its platform draws it, in proportion: a page cover
 * wide, a story narrow, so every mock-up fits its own shape.
 */
export const postWidth = (platform: GuidePost["platform"]) =>
  `${Math.min(44, Math.max(20, socialMockWidth(platform) / 24))}rem`;

/**
 * The kit's posts whose frames are still on their board. A post whose frame
 * was deleted, or whose board is gone, is left out of the guide rather than
 * shown as "Source frame unavailable". While the boards load, every post
 * counts.
 */
export const useLiveSocialPosts = (
  kit: BrandKit | null | undefined
): GuidePost[] => useLivePosts(shownPosts(kit?.resolvedDoc.socialPosts ?? []));

/**
 * The posts whose frame is still on its board (useLiveSocialPosts), for any
 * list of posts: the client's desk and the Social posts page read the kit
 * their own way. A frame deleted on the canvas takes its posts off the page.
 */
export const useLivePosts = (posts: GuidePost[]): GuidePost[] => {
  const ids = [...new Set(posts.map((p) => p.boardId))];
  const { data, error } = useSWR(
    ids.length ? ["guide-social-boards", ...ids] : null,
    () => Promise.all(ids.map((id) => readPostBoard(id).catch(() => null))),
    { refreshInterval: 10_000 }
  );
  if (!data || error) {
    return posts;
  }
  const boards = data;
  return posts.filter((post) => {
    const board = boards.find((b) => b?.id === post.boardId);
    return (board?.items ?? []).some(
      (i) => i.id === post.frameId && i.kind === "frame"
    );
  });
};

export function GuideSocialPosts({ kit }: { kit: BrandKit }) {
  const posts = useLiveSocialPosts(kit);
  return (
    <SavedSocialBrand.Provider value={socialBrandFor(kit)}>
      <GuideReel
        items={posts.map((post) => ({
          caption: post.caption || GUIDE_PLATFORMS[post.platform],
          id: postKey(post),
          label: GUIDE_PLATFORMS[post.platform],
          node: <SocialPost post={post} />,
          width: postWidth(post.platform),
        }))}
        label="Social posts"
      />
    </SavedSocialBrand.Provider>
  );
}
