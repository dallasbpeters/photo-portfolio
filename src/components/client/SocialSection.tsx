import { Copy, Download, ExternalLink } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import useSWR from "swr";
import type { GuidePost } from "../../../config/guideSocialPosts.js";
import { postKey } from "../../../config/guideSocialPosts.js";
import { brandSocialPath } from "../../../config/kitSlug";
import { renderFrameAt } from "../../boards/io/frameRender";
import {
  SavedSocialBrand,
  socialBrandFor,
} from "../../boards/studio/socialBrand";
import type { BrandKit } from "../../services/brandKitService";
import { clientBrandsApi } from "../../services/clientBrandsApi";
import { setGuideReader } from "../../services/guideReader";
import {
  clientSocialApi,
  readPostBoard,
} from "../../services/socialPostService";
import {
  postWidth,
  SocialPost,
  useLiveSocialPosts,
} from "../brandGuide/GuideSocialPosts";
import { ClientSocialDesk } from "../socialPosts/ClientSocialDesk";
import { Button } from "../ui/button";
import { PageLoader } from "../ui/PageLoader";
import { DeliverableComments } from "./DeliverableComments";
import { downloadHref } from "./downloadHref";
import "../brandGuide/GuideSocialPosts.css";
import "../socialPosts/SocialPosting.css";
import "./SocialSection.css";

const FILE_SAFE = /[^a-z0-9]+/gi;

const saveFile = (blob: Blob, name: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
};

/** One post as its platform shows it, its caption to copy, its PNG to keep. */
function PostCard({ post }: { post: GuidePost }) {
  const [busy, setBusy] = useState(false);
  // The same read the picture above makes: one request for both.
  const { data: board } = useSWR(["guide-social-board", post.boardId], () =>
    readPostBoard(post.boardId)
  );
  const items = board?.items ?? [];
  const frame = items.find((i) => i.id === post.frameId && i.kind === "frame");

  const download = async () => {
    if (!frame) {
      return;
    }
    setBusy(true);
    try {
      const name = `${post.platform}-${frame.body ?? "post"}`
        .replace(FILE_SAFE, "-")
        .toLowerCase();
      saveFile(await renderFrameAt(frame, items, 1), `${name}.png`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't draw the picture");
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(post.caption ?? "");
      toast.success("Caption copied");
    } catch {
      toast.error("Couldn't copy the caption");
    }
  };

  return (
    <li
      className="client-social__post"
      style={{ width: postWidth(post.platform) }}
    >
      <SocialPost post={post} />
      {post.caption ? (
        <p className="client-social__caption">{post.caption}</p>
      ) : null}
      <div className="client-area__actions">
        {post.caption ? (
          <Button
            onClick={() => void copy()}
            size="sm"
            type="button"
            variant="ghost"
          >
            <Copy aria-hidden size={14} /> Copy caption
          </Button>
        ) : null}
        <Button
          disabled={busy || !frame}
          onClick={() => void download()}
          size="sm"
          type="button"
          variant="outline"
        >
          <Download aria-hidden size={14} /> PNG
        </Button>
      </div>
    </li>
  );
}

/** The posts to change and to post, through the brand's client link. */
function Desk({ token }: { token: string }) {
  const { data: kit, mutate } = useSWR(["client-kit", token], () =>
    clientSocialApi.kit(token)
  );
  return kit ? (
    <div className="client-social__desk">
      <ClientSocialDesk
        kit={kit}
        onKit={(saved) => mutate(saved, { revalidate: false })}
        token={token}
      />
    </div>
  ) : (
    <PageLoader label="Loading social posts" size={20} />
  );
}

const made = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

/**
 * The brand's social media: each post as its platform shows it, and the packs
 * of one design at every platform's size. With posting set up, a client
 * changes a post's caption, platform and words here, connects their accounts
 * and posts: the same desk as the Social posts page. Without it, they take
 * the picture and the caption. Adding and removing posts stay the studio's.
 */
export function SocialSection({
  kit,
  own,
}: {
  kit: BrandKit;
  /** The client's own account; not the admin looking at their page. */
  own: boolean;
}) {
  // A client reads the posts' boards through the brand; the admin as usual.
  // Set as the section draws, before the posts below ask for their boards.
  setGuideReader(own ? { id: kit.id, kind: "client" } : null);
  useEffect(() => () => setGuideReader(null), []);

  const posts = useLiveSocialPosts(kit);
  const { data: packs = [] } = useSWR(["client-packs", kit.id], () =>
    clientBrandsApi.packs(kit.id)
  );
  // The key to change and post them. Until it is known, nothing is drawn:
  // the plain cards would flash, then be replaced.
  const { data: link, error: noLink } = useSWR(
    ["client-social-link", kit.id],
    () => clientBrandsApi.socialLink(kit.id)
  );
  const token = link?.token ?? null;
  const waiting = !(link || noLink);
  const nothing = posts.length === 0 && packs.length === 0;

  return (
    <section className="client-area__section">
      <header className="client-area__head">
        <h2 className="client-area__title">Social media</h2>
        {own ? null : (
          <div className="client-area__actions">
            <Link className="quiet-link" to={brandSocialPath(kit.id)}>
              Edit the posts
            </Link>
          </div>
        )}
      </header>
      {nothing ? (
        <p className="client-social__note">
          {own
            ? "No social posts yet. They show here when the studio adds them."
            : "No social posts yet. On a canvas, select a frame and add it to the brand's social posts, or send a social pack from a design."}
        </p>
      ) : null}
      {waiting && posts.length > 0 ? (
        <PageLoader label="Loading social posts" size={20} />
      ) : null}
      {token && posts.length > 0 ? (
        <SavedSocialBrand.Provider value={socialBrandFor(kit)}>
          <Desk token={token} />
        </SavedSocialBrand.Provider>
      ) : null}
      {posts.length > 0 && !token && !waiting ? (
        <div className="client-area__block">
          <h3 className="client-portal__name">Posts</h3>
          <SavedSocialBrand.Provider value={socialBrandFor(kit)}>
            <ul className="client-social__posts">
              {posts.map((post) => (
                <PostCard key={postKey(post)} post={post} />
              ))}
            </ul>
          </SavedSocialBrand.Provider>
        </div>
      ) : null}
      {packs.length > 0 ? (
        <div className="client-area__block">
          <h3 className="client-portal__name">Packs at every size</h3>
          <ul className="client-social__packs">
            {packs.map((pack) => (
              <li className="client-social__pack" key={pack.token}>
                <span className="client-social__pack-name">{pack.title}</span>
                <span className="client-social__pack-facts">
                  {pack.count} sizes · {made(pack.createdAt)}
                </span>
                <DeliverableComments
                  anchor={`pack:${pack.token}`}
                  canReply={!own}
                  kitId={kit.id}
                />
                <span className="client-area__actions">
                  <Link
                    className="client-social__link"
                    to={`/pack/${encodeURIComponent(pack.token)}`}
                  >
                    <ExternalLink aria-hidden size={14} /> Open
                  </Link>
                  {pack.zipUrl ? (
                    <a
                      className="client-social__link"
                      href={downloadHref(pack.zipUrl)}
                    >
                      <Download aria-hidden size={14} /> All sizes
                    </a>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {posts.length > 0 ? (
        <div className="client-area__block">
          <h3 className="client-portal__name">Comments on posts</h3>
          {posts.map((post) => (
            <div key={postKey(post)}>
              <p className="client-portal__note">
                {post.platform} · {post.caption || "Untitled post"}
              </p>
              <DeliverableComments
                anchor={`${post.boardId}:${post.frameId}`}
                canReply={!own}
                kitId={kit.id}
              />
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}
