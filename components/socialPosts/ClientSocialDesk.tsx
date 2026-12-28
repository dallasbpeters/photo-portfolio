import { useEffect, useState } from "react";
import type { GuidePost } from "../../config/guideSocialPosts";
import type { BrandKit } from "../../services/brandKitService";
import {
  clientSocialApi,
  setSocialClient,
} from "../../services/socialPostService";
import { useLivePosts } from "../brandGuide/GuideSocialPosts";
import { SocialAccounts } from "./SocialAccounts";
import { SocialPostsList } from "./SocialPostsList";
import { SocialPostsTabs } from "./SocialPostsTabs";
// The rows' layout, which the desk needs wherever it is shown.
import "../../app/spa-pages/SocialPostsPage.css";

type ClientKit = BrandKit & { slug: string };

/**
 * The client's working parts of the Social posts page: their accounts, and
 * each post with its platform, caption, date and the words on its picture to
 * change, and to post. Every call goes through the kit's client link
 * (`token`), so it needs no admin login.
 *
 * Shown on the client's own page (ClientSocialPosts.tsx) and in the client
 * area's Social media section (SocialSection.tsx): one desk, two doors.
 */
export function ClientSocialDesk({
  kit,
  onKit,
  token,
}: {
  kit: ClientKit;
  /** The kit as saved, to show in place of the one held. */
  onKit: (saved: ClientKit) => Promise<unknown> | unknown;
  token: string;
}) {
  // Set before the rows first fetch, so every call goes through the link.
  useState(() => setSocialClient(token));
  useEffect(() => {
    setSocialClient(token);
    return () => setSocialClient(null);
  }, [token]);

  // A post whose frame was deleted on its canvas is not shown.
  const posts = useLivePosts(kit.doc.socialPosts);
  const save = async (post: GuidePost, next: GuidePost) => {
    // null takes a track or a date off: undefined would leave it as it was.
    const saved = await clientSocialApi.savePost(token, post, {
      caption: next.caption,
      // Only a reconnect changes the frame: the server refuses any other.
      ...(next.frameId === post.frameId ? {} : { frameId: next.frameId }),
      plannedFor: next.plannedFor ?? null,
      platform: next.platform,
      sound: next.sound ?? null,
    });
    await onKit(saved);
  };

  return (
    <>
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
    </>
  );
}
