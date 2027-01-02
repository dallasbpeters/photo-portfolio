import { ArrowLeft, Plus } from "lucide-react";
import { useState } from "react";
import { Toaster, toast } from "sonner";
import useSWR from "swr";
import { Link, useParams } from "@/lib/nextRouterCompat";
import {
  SavedSocialBrand,
  socialBrandFor,
} from "../../boards/studio/socialBrand";
import { ConfirmProvider } from "../../components/admin/ConfirmProvider";
import { useLivePosts } from "../../components/brandGuide/GuideSocialPosts";
import { AddSocialPost } from "../../components/socialPosts/AddSocialPost";
import { SocialAccounts } from "../../components/socialPosts/SocialAccounts";
import { SocialPostsList } from "../../components/socialPosts/SocialPostsList";
import { SocialPostsTabs } from "../../components/socialPosts/SocialPostsTabs";
import {
  saveSocialPosts,
  withoutPost,
} from "../../components/socialPosts/socialPostEdits";
import { Button } from "../../components/ui/button";
import { PageLoader } from "../../components/ui/PageLoader";
import {
  type GuidePost,
  postKey,
  withPost,
} from "../../config/guideSocialPosts";
import { adminGuidePath, brandGuidePath } from "../../config/kitSlug";
import { brandKitsApi } from "../../services/brandKitService";
import { authStorage } from "../../services/portfolioService";
import { ClientSocialPosts } from "./ClientSocialPosts";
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

/** The client's link (?k=<token>) opens their own page; else the owner's. */
export function SocialPostsPage() {
  const [token] = useState(() =>
    new URLSearchParams(window.location.search).get("k")
  );
  return token ? <ClientSocialPosts token={token} /> : <OwnerSocialPosts />;
}

/**
 * Opened without the client's private link, and not signed in: where to go
 * instead, never a dead end. The posts are on the guide for anyone; the
 * page to change them needs the link that ends in ?k=, or the owner's login.
 */
function NoAccess() {
  const { kitId = "" } = useParams<{ kitId: string }>();
  return (
    <main className="social-page__message dark">
      <p>
        This page needs your private link: the one that ends in <code>?k=</code>
        . Ask for it if you don't have it.
      </p>
      <p>
        <Link to={`${brandGuidePath(kitId)}#social-posts`}>
          See the posts on the brand guide
        </Link>{" "}
        · <Link to="/admin">Sign in</Link>
      </p>
    </main>
  );
}

const NO_POSTS: GuidePost[] = [];

function OwnerSocialPosts() {
  const [authed] = useState(() => Boolean(authStorage.getToken()));
  const { kitId, missing } = useRouteKit(authed, "social");
  const {
    data: kit,
    error,
    mutate,
  } = useSWR(authed && kitId ? ["kit", kitId] : null, () =>
    brandKitsApi.get(kitId as string)
  );
  const [adding, setAdding] = useState(false);
  // A post whose frame was deleted on its canvas is not shown.
  const live = useLivePosts(kit?.doc.socialPosts ?? NO_POSTS);

  if (!authed) {
    return <NoAccess />;
  }
  if (error || missing) {
    return (
      <p className="social-page__message dark">Couldn't load this brand kit.</p>
    );
  }
  if (!kit) {
    return (
      <div className="social-page__message dark">
        <PageLoader label="Loading social posts" />
      </div>
    );
  }

  // Drafts first: they are what is waiting on the owner.
  const posts = [...live].sort(
    (a, b) => Number(b.draft === true) - Number(a.draft === true)
  );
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

  return (
    <ConfirmProvider>
      {/* Every row's messages (posted, failed, saved) show here. */}
      <Toaster position="top-center" theme="dark" />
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

          <SocialPostsTabs
            kitId={kit.id}
            list={
              <SocialPostsList
                added={adding ? <AddSocialPost onAdd={add} /> : null}
                empty="No social posts yet. Add one from a board's frame above, or from a frame's toolbar on the canvas."
                kitId={kit.id}
                onChange={(post, next) =>
                  change((all) => withPost(all, post, next))
                }
                onRemove={async (post) => {
                  try {
                    await change((all) => withoutPost(all, post));
                    toast.success("Removed");
                  } catch (e) {
                    toast.error(
                      e instanceof Error ? e.message : "Couldn't remove it"
                    );
                  }
                }}
                posts={posts}
                sounds={kit.resolvedDoc.sounds ?? []}
                tools={
                  <Button
                    aria-expanded={adding}
                    onClick={() => setAdding((was) => !was)}
                    size="sm"
                  >
                    <Plus aria-hidden size={14} /> Add a post
                  </Button>
                }
              />
            }
            onChange={(post, next) =>
              change((all) => withPost(all, post, next))
            }
            posts={posts}
          />
        </main>
      </SavedSocialBrand.Provider>
    </ConfirmProvider>
  );
}
