import { ArrowLeft, Plus, Search } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import useSWR from "swr";
import {
  GUIDE_PLATFORMS,
  type GuidePost,
  postKey,
} from "../../config/guideSocialPosts.js";
import { adminGuidePath } from "../../config/kitSlug";
import { SavedSocialBrand, socialBrandFor } from "../boards/studio/socialBrand";
import { ConfirmProvider } from "../components/admin/ConfirmProvider";
import { AddSocialPost } from "../components/socialPosts/AddSocialPost";
import { SocialAccounts } from "../components/socialPosts/SocialAccounts";
import { SocialPostRow } from "../components/socialPosts/SocialPostRow";
import {
  saveSocialPosts,
  withoutPost,
  withPost,
} from "../components/socialPosts/socialPostEdits";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { PageLoader } from "../components/ui/PageLoader";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";
import { brandKitsApi } from "../services/brandKitService";
import { authStorage } from "../services/portfolioService";
import { useRouteKit } from "./useRouteKit";
import "./SocialPostsPage.css";

/**
 * Every social post in a brand kit, off the canvas: each shown as its
 * platform shows it, with its platform, caption and the words on its
 * picture to change beside it, a PNG to download, its board to open, and a
 * way to add one from any board's frame. For a client who should never need
 * to find a frame on a canvas to change a word.
 *
 * At /brand/<slug>/social. The posts are the kit's own list
 * (doc.socialPosts), so the guide and the canvas show the same.
 */

const ALL = "all";

export function SocialPostsPage() {
  const [authed] = useState(() => Boolean(authStorage.getToken()));
  const { kitId, missing } = useRouteKit(authed, "social");
  const {
    data: kit,
    error,
    mutate,
  } = useSWR(authed && kitId ? ["kit", kitId] : null, () =>
    brandKitsApi.get(kitId as string)
  );
  const [platform, setPlatform] = useState(ALL);
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);

  if (!authed) {
    return <p className="social-page__message">Sign in to manage posts.</p>;
  }
  if (error || missing) {
    return (
      <p className="social-page__message">Couldn't load this brand kit.</p>
    );
  }
  if (!kit) {
    return (
      <div className="social-page__message">
        <PageLoader label="Loading social posts" />
      </div>
    );
  }

  const posts = kit.doc.socialPosts;
  const change = async (update: (all: GuidePost[]) => GuidePost[]) => {
    const saved = await saveSocialPosts(kit.id, update);
    await mutate(saved, { revalidate: false });
  };
  const add = async (post: GuidePost) => {
    if (posts.some((p) => postKey(p) === postKey(post))) {
      toast.info("That post is already here");
      return;
    }
    try {
      await change((all) => [...all, post]);
      toast.success("Post added");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't add the post");
    }
  };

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
    <ConfirmProvider>
      <SavedSocialBrand.Provider value={socialBrandFor(kit)}>
        <main className="social-page dark" data-surface="board">
          <header className="social-page__head">
            <Link className="social-page__back" to={adminGuidePath(kit.id)}>
              <ArrowLeft aria-hidden size={14} /> {kit.name} guide
            </Link>
            <h1 className="social-page__title">Social posts</h1>
            <p className="social-page__count">
              {posts.length} {posts.length === 1 ? "post" : "posts"}
            </p>
          </header>

          <SocialAccounts kitId={kit.id} />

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
            <Button
              aria-expanded={adding}
              onClick={() => setAdding((was) => !was)}
              size="sm"
            >
              <Plus aria-hidden size={14} /> Add a post
            </Button>
          </div>

          {adding ? <AddSocialPost onAdd={add} /> : null}

          {posts.length === 0 ? (
            <p className="social-page__empty">
              No social posts yet. Add one from a board's frame above, or from a
              frame's toolbar on the canvas.
            </p>
          ) : null}
          {posts.length > 0 && shown.length === 0 ? (
            <p className="social-page__empty">No posts match.</p>
          ) : null}

          <div className="social-page__list">
            {shown.map((post) => (
              <SocialPostRow
                key={postKey(post)}
                kitId={kit.id}
                onChange={(next) => change((all) => withPost(all, post, next))}
                onRemove={async () => {
                  try {
                    await change((all) => withoutPost(all, post));
                    toast.success("Removed");
                  } catch (e) {
                    toast.error(
                      e instanceof Error ? e.message : "Couldn't remove it"
                    );
                  }
                }}
                post={post}
              />
            ))}
          </div>
        </main>
      </SavedSocialBrand.Provider>
    </ConfirmProvider>
  );
}
