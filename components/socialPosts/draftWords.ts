import type { GuidePost } from "../../config/guideSocialPosts";

/** What a save says: a draft's goes nowhere but here. */
export const savedWords = ({ draft }: GuidePost): string =>
  draft
    ? "Saved. Still a draft, so only you see it"
    : "Saved: the guide and the board show it now";

export const removeWords = ({ draft }: GuidePost): string =>
  draft
    ? "It leaves this list. The frame stays on its board."
    : "It leaves the brand guide and this list. The frame stays on its board.";
