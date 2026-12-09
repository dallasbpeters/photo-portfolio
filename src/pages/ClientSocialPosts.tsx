import { ArrowLeft } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Toaster } from "sonner";
import useSWR from "swr";
import type { GuidePost } from "../../config/guideSocialPosts.js";
import { brandGuidePath } from "../../config/kitSlug";
import { SavedSocialBrand, socialBrandFor } from "../boards/studio/socialBrand";
import { ConfirmProvider } from "../components/admin/ConfirmProvider";
import { SocialAccounts } from "../components/socialPosts/SocialAccounts";
import { SocialPostsList } from "../components/socialPosts/SocialPostsList";
import { SocialPostsTabs } from "../components/socialPosts/SocialPostsTabs";
import { PageLoader } from "../components/ui/PageLoader";
import {
  clientSocialApi,
  setSocialClient,
} from "../services/socialPostService";

/**
 * The client's own Social posts page, from the link they were sent
 * (/brand/<slug>/social?k=<token>). No login: the token opens this kit
 * only. They change a post's platform, caption and the words on its picture,
 * download its PNG, connect their own accounts and post to them. Removing or
 * adding posts, boards and the link itself stay with the owner.
 */
export function ClientSocialPosts({ token }: { token: string }) {
  // Set before the rows first fetch, so every call goes through the link.
  useState(() => setSocialClient(token));
  useEffect(() => {
    setSocialClient(token);
    return () => setSocialClient(null);
  }, [token]);

  const {
    data: kit,
    error,
    mutate,
  } = useSWR(["client-kit", token], () => clientSocialApi.kit(token));

  useEffect(() => {
    if (kit) {
      document.title = `Social posts · ${kit.name}`;
    }
  }, [kit]);

  if (error) {
    return (
      <main className="social-page__message dark">
        <h1 className="social-page__title">This link isn't available</h1>
        <p>Ask whoever sent it for a new one.</p>
      </main>
    );
  }
  if (!kit) {
    return (
      <div className="social-page__message dark">
        <PageLoader label="Loading social posts" />
      </div>
    );
  }

  const posts = kit.doc.socialPosts;
  const save = async (post: GuidePost, next: GuidePost) => {
    // null takes a track or a date off: undefined would leave it as it was.
    const saved = await clientSocialApi.savePost(token, post, {
      caption: next.caption,
      plannedFor: next.plannedFor ?? null,
      platform: next.platform,
      sound: next.sound ?? null,
    });
    await mutate(saved, { revalidate: false });
  };
  return (
    <ConfirmProvider>
      <Toaster position="top-center" theme="dark" />
      <SavedSocialBrand.Provider value={socialBrandFor(kit)}>
        <main className="social-page dark" data-surface="board">
          <header className="social-page__head">
            <Link className="social-page__back" to={brandGuidePath(kit.slug)}>
              <ArrowLeft aria-hidden size={14} /> {kit.name} brand guide
            </Link>
            <h1 className="social-page__title">Social posts</h1>
            <p className="social-page__count">
              {posts.length} {posts.length === 1 ? "post" : "posts"}. Change a
              caption or the words on a picture and press Save. The brand guide
              shows it right away.
            </p>
          </header>

          <SocialAccounts client kitId={kit.id} />

          <SocialPostsTabs
            kitId={kit.id}
            list={
              <SocialPostsList
                empty="No social posts yet."
                kitId={kit.id}
                onChange={save}
                posts={posts}
                saveWords={(post, edits) =>
                  clientSocialApi.saveWords(token, post, edits)
                }
                sounds={kit.resolvedDoc.sounds ?? []}
              />
            }
            onChange={save}
            posts={posts}
          />
        </main>
      </SavedSocialBrand.Provider>
    </ConfirmProvider>
  );
}
