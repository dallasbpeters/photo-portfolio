import { holders, type MemberBox } from "../../config/frameMembership.js";
import { type GuidePost, shownPosts } from "../../config/guideSocialPosts.js";

/**
 * The frames on a board that are still the owner's alone. Covers puts its
 * posts on one board as drafts, each frame marked `ownerOnly`, and a client's
 * link opens the whole board of any post it shows. So a marked frame, and
 * what is on it, leaves the board unless a post the client sees shows it.
 */

const isOwnerOnly = (item: MemberBox): boolean =>
  item.kind === "frame" &&
  (item.config as { ownerOnly?: unknown } | null | undefined)?.ownerOnly ===
    true;

export const withoutOwnerFrames = <T extends MemberBox>(
  items: readonly T[],
  posts: readonly GuidePost[]
): T[] => {
  const shown = new Set(shownPosts(posts).map((post) => post.frameId));
  const hidden = new Set(
    items
      .filter((item) => isOwnerOnly(item) && !shown.has(item.id))
      .map((item) => item.id)
  );
  // A draft's frame stays out even where its mark was lost.
  for (const post of posts) {
    if (post.draft && !shown.has(post.frameId)) {
      hidden.add(post.frameId);
    }
  }
  if (hidden.size === 0) {
    return [...items];
  }
  const held = holders(items);
  const isHidden = (id: string | null | undefined): boolean => {
    for (let at = id, steps = 0; at && steps < 10; steps += 1) {
      if (hidden.has(at)) {
        return true;
      }
      at = held.get(at) ?? null;
    }
    return false;
  };
  return items.filter((item) => !isHidden(item.id));
};
