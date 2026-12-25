import { ArrowLeft } from "lucide-react";
import { useEffect } from "react";
import { Toaster } from "sonner";
import useSWR from "swr";
import { Link } from "@/lib/nextRouterCompat";
import {
  SavedSocialBrand,
  socialBrandFor,
} from "../../boards/studio/socialBrand";
import { ConfirmProvider } from "../../components/admin/ConfirmProvider";
import { ClientSocialDesk } from "../../components/socialPosts/ClientSocialDesk";
import { PageLoader } from "../../components/ui/PageLoader";
import { brandGuidePath } from "../../config/kitSlug";
import { clientSocialApi } from "../../services/socialPostService";

/**
 * The client's own Social posts page, from the link they were sent
 * (/brand/<slug>/social?k=<token>). No login: the token opens this kit
 * only. They change a post's platform, caption and the words on its picture,
 * download its PNG, connect their own accounts and post to them. Removing or
 * adding posts, boards and the link itself stay with the owner.
 */
export function ClientSocialPosts({ token }: { token: string }) {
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

          <ClientSocialDesk
            kit={kit}
            onKit={(saved) => mutate(saved, { revalidate: false })}
            token={token}
          />
        </main>
      </SavedSocialBrand.Provider>
    </ConfirmProvider>
  );
}
