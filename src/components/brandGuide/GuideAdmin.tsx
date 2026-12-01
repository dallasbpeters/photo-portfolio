import { Eye, FileText, Megaphone, PenLine, Printer } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { brandSocialPath } from "../../../config/kitSlug";
import { type BrandKit, brandKitsApi } from "../../services/brandKitService";
import { MakePages } from "./GuideGuidelines";
import { GuideSectionHead } from "./GuideShell";
import { GuideSocialPosts } from "./GuideSocialPosts";
import { PublicGuideSwitch } from "./PublicGuideSwitch";

/**
 * The guide's admin-only parts, apart from the page so a public reader's guide
 * (api/_lib/publicGuide.ts) can leave them out in one place.
 */

export const downloadDesignMd = async (kitId: string, publicGuide = false) => {
  try {
    const text = await brandKitsApi.designMd(kitId, publicGuide);
    const url = URL.createObjectURL(
      new Blob([text], { type: "text/markdown" })
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "DESIGN.md";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  } catch (e) {
    toast.error(e instanceof Error ? e.message : "Couldn't make the DESIGN.md");
  }
};

const PrintButton = () => (
  <button className="guide-btn" onClick={() => window.print()} type="button">
    <Printer aria-hidden size={14} /> Print
  </button>
);

const DesignMdButton = ({
  kitId,
  publicGuide = false,
}: {
  kitId: string;
  publicGuide?: boolean;
}) => (
  <button
    className="guide-btn guide-btn--fill"
    onClick={() => void downloadDesignMd(kitId, publicGuide)}
    title="The brand as DESIGN.md, for coding and design agents"
    type="button"
  >
    <FileText aria-hidden size={14} /> DESIGN.md
  </button>
);

/** The bar's buttons: everything for the admin; posts, Print and DESIGN.md for a client. */
export function GuideBarActions({
  authed,
  hasPages,
  hasPosts,
  kit,
  preview = false,
  onSaved,
  slug,
}: {
  authed: boolean;
  hasPages: boolean;
  hasPosts: boolean;
  kit: BrandKit;
  preview?: boolean;
  onSaved: () => Promise<unknown>;
  slug: string | undefined;
}) {
  const [writing, setWriting] = useState(false);
  // A client sees what's theirs to use: the posts, DESIGN.md and Print.
  if (!authed) {
    return (
      <>
        {preview ? (
          <a className="guide-btn" href="?">
            <Eye aria-hidden size={14} /> Exit client preview
          </a>
        ) : null}
        {hasPosts ? (
          <a
            className="guide-btn"
            href="#social-posts"
            title="The brand's social posts, as each platform shows them"
          >
            <Megaphone aria-hidden size={14} /> Social posts
          </a>
        ) : null}
        <PrintButton />
        <DesignMdButton kitId={kit.id} publicGuide />
      </>
    );
  }

  const writeGuidelines = async () => {
    setWriting(true);
    try {
      await brandKitsApi.writeGuidelines(kit.id);
      await onSaved();
      toast.success("Guidelines written. They're on the page now.");
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : "Couldn't write the guidelines"
      );
    } finally {
      setWriting(false);
    }
  };

  return (
    <>
      {slug ? (
        <PublicGuideSwitch kit={kit} onSaved={onSaved} slug={slug} />
      ) : null}
      {/* Always offered: a private kit previews as "not shared", which is
          what a client gets until it's switched to Public. */}
      <a
        className="guide-btn"
        href="?as=client"
        title="See the guide as a client does, without signing out"
      >
        <Eye aria-hidden size={14} /> Preview as client
      </a>
      <button
        className="guide-btn"
        disabled={writing}
        onClick={() => void writeGuidelines()}
        title="Have Claude write the brand's guidelines from this kit"
        type="button"
      >
        <PenLine aria-hidden size={14} />
        {writing ? "Writing…" : "Write guidelines"}
      </button>
      {hasPages ? null : (
        <MakePages again={false} className="guide-btn" kit={kit} />
      )}
      {/* Up here as well as by the posts: down the page, it was missed. */}
      <Link
        className="guide-btn"
        title="Every social post, to change its words, platform and picture"
        to={brandSocialPath(kit.id)}
      >
        <Megaphone aria-hidden size={14} /> Social posts
      </Link>
      <PrintButton />
      <DesignMdButton kitId={kit.id} />
    </>
  );
}

/**
 * The social posts section. A public reader sees it only when there are posts
 * to see, and never the editing link or the how-to for an empty list.
 */
export function GuideSocialSection({
  authed,
  kit,
  posts,
}: {
  authed: boolean;
  kit: BrandKit;
  posts: number;
}) {
  if (!(authed || posts > 0)) {
    return null;
  }
  return (
    <section className="guide-sec" id="social-posts">
      <GuideSectionHead title="Social posts" />
      {authed ? (
        <p className="guide-social__manage">
          <Link className="guide-btn" to={brandSocialPath(kit.id)}>
            Edit social posts
          </Link>
        </p>
      ) : null}
      {posts > 0 ? (
        <GuideSocialPosts kit={kit} />
      ) : (
        <div className="guide-social__empty">
          <p className="guide-subhead">No social posts yet</p>
          <p>
            Select a frame on a canvas board and choose Add all platform
            previews in its toolbar. LinkedIn, X, and Facebook versions will
            appear here.
          </p>
        </div>
      )}
    </section>
  );
}
