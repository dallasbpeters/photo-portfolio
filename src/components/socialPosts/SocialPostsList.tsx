import { Search } from "lucide-react";
import { type ReactNode, useState } from "react";
import {
  GUIDE_PLATFORMS,
  type GuidePost,
  postKey,
} from "../../../config/guideSocialPosts.js";
import type { KitSound } from "../../../config/kitSound.js";
import { Input } from "../ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import { SocialPostRow } from "./SocialPostRow";

/**
 * The Social posts page's list, for the owner and the client alike: a
 * platform filter and a search over the captions, then each post's row.
 * The owner's extras (adding a post, removing one) come in from the page.
 */

const ALL = "all";

export function SocialPostsList({
  added,
  empty,
  kitId,
  onChange,
  onRemove,
  posts,
  saveWords,
  sounds = [],
  tools,
}: {
  /** Shown under the tools: the owner's "Add a post" panel when open. */
  added?: ReactNode;
  /** What to say when the kit has no posts. */
  empty: string;
  kitId: string;
  onChange: (post: GuidePost, next: GuidePost) => Promise<void>;
  onRemove?: (post: GuidePost) => Promise<void>;
  posts: GuidePost[];
  saveWords?: (
    post: GuidePost,
    edits: ReadonlyMap<string, string>
  ) => Promise<unknown>;
  /** The kit's sound tracks, for video posts to pick from. */
  sounds?: readonly KitSound[];
  /** More controls at the end of the tools row. */
  tools?: ReactNode;
}) {
  const [platform, setPlatform] = useState(ALL);
  const [query, setQuery] = useState("");

  const words = query.trim().toLowerCase();
  const shown = posts.filter(
    (p) =>
      (platform === ALL || p.platform === platform) &&
      (!words ||
        `${GUIDE_PLATFORMS[p.platform]} ${p.caption ?? ""}`
          .toLowerCase()
          .includes(words))
  );
  const platforms = [
    { label: "Every platform", value: ALL },
    ...[...new Set(posts.map((p) => p.platform))].map((p) => ({
      label: GUIDE_PLATFORMS[p],
      value: p,
    })),
  ];

  return (
    <>
      <div className="social-page__tools">
        <Select
          items={platforms}
          onValueChange={(next) => next && setPlatform(next)}
          value={platform}
        >
          <SelectTrigger aria-label="Platform" tone="board" width="fit">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {platforms.map((p) => (
              <SelectItem key={p.value} value={p.value}>
                {p.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="social-page__search">
          <Search aria-hidden size={14} />
          <Input
            aria-label="Search posts"
            id="social-search"
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search captions"
            tone="board"
            value={query}
          />
        </div>
        {tools}
      </div>

      {added}

      {posts.length === 0 ? (
        <p className="social-page__empty">{empty}</p>
      ) : null}
      {posts.length > 0 && shown.length === 0 ? (
        <p className="social-page__empty">No posts match.</p>
      ) : null}

      <div className="social-page__list">
        {shown.map((post) => (
          <SocialPostRow
            key={postKey(post)}
            kitId={kitId}
            onChange={(next) => onChange(post, next)}
            onRemove={onRemove ? () => onRemove(post) : undefined}
            post={post}
            saveWords={
              saveWords ? (edits) => saveWords(post, edits) : undefined
            }
            sounds={sounds}
            taken={posts
              .filter(
                (other) =>
                  other !== post &&
                  other.boardId === post.boardId &&
                  other.platform === post.platform
              )
              .map((other) => other.frameId)}
          />
        ))}
      </div>
    </>
  );
}
