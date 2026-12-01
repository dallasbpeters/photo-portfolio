import { useEffect, useState } from "react";
import useSWR from "swr";
import {
  GUIDE_PLATFORMS,
  type GuidePost,
  postKey,
} from "../../../config/guideSocialPosts.js";
import { pageDesignOf } from "../../../config/pageDesign.js";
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
import type { BrandKit } from "../../services/brandKitService";
import { boardsApi } from "../../services/portfolioService";
import { readPostBoard } from "../../services/socialPostService";
import type { BoardItem } from "../../types";
import { PageLoader } from "../ui/PageLoader";
import { GuideReel } from "./GuideReel";
import { headlineOf } from "./postCopy";
import "./GuideSocialPosts.css";

/** The longest side a frame is drawn at for the guide: sharp at full width. */
const GUIDE_SIDE = 3200;

/** Up to twice the frame's size, and no more than GUIDE_SIDE on its long side. */
const guideDensity = (frame: BoardItem): number => {
  const base = exportWidthFor(frame);
  const longest = base * Math.max(1, frame.height / Math.max(frame.width, 1));
  return Math.max(1, Math.min(2, GUIDE_SIDE / Math.max(longest, 1)));
};

export function FramePicture({
  frame,
  items,
  boardId,
}: {
  frame: BoardItem;
  items: BoardItem[];
  boardId: string;
}) {
  // Drawn here, sharp: the copy stored for a run is capped at 2048 wide and
  // drawn at the frame's own size, so it went soft across a guide's width.
  const { data: blob, error } = useSWR(
    ["guide-frame-picture", boardId, frame.id, frameKeyOf(frame, items)],
    () => renderFrameAt(frame, items, guideDensity(frame)),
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
): GuidePost[] => {
  const posts = kit?.resolvedDoc.socialPosts ?? [];
  const ids = [...new Set(posts.map((p) => p.boardId))];
  const { data, error } = useSWR(
    ids.length ? ["guide-social-boards", ...ids] : null,
    () => Promise.all(ids.map((id) => boardsApi.get(id).catch(() => null))),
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
