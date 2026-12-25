import {
  Eye,
  FileText,
  Link2,
  Megaphone,
  PenLine,
  Printer,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Link } from "@/lib/nextRouterCompat";
import {
  adminGuidePath,
  brandGuidePath,
  brandSocialPath,
} from "../../config/kitSlug";
import { type BrandKit, brandKitsApi } from "../../services/brandKitService";
import { clientBrandsApi } from "../../services/clientBrandsApi";
import { MakePages } from "./GuideGuidelines";
import { GuideSectionHead } from "./GuideShell";
import { GuideSocialPosts } from "./GuideSocialPosts";
import { PublicGuideSwitch } from "./PublicGuideSwitch";

/**
 * The guide's admin-only parts, apart from the page so a public reader's guide
 * (api/_lib/publicGuide.ts) can leave them out in one place.
 */

/** Who the guide is drawn for, which decides where its DESIGN.md comes from. */
export type GuideFor = "admin" | "client" | "public";

export const downloadDesignMd = async (kitId: string, guideFor: GuideFor) => {
  try {
    const text =
      guideFor === "client"
        ? await clientBrandsApi.designMd(kitId)
        : await brandKitsApi.designMd(kitId, guideFor === "public");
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
  guideFor,
  kitId,
}: {
  guideFor: GuideFor;
  kitId: string;
}) => (
  <button
    className="guide-btn guide-btn--fill"
    onClick={() => void downloadDesignMd(kitId, guideFor)}
    title="The brand as DESIGN.md, for coding and design agents"
    type="button"
  >
    <FileText aria-hidden size={14} /> DESIGN.md
  </button>
);

/**
 * Copies the guide's public address, the one to send. From the admin's view
 * of a guide that isn't public yet, it says so: the link opens only once the
 * guide is shared.
 */
export const CopyLinkButton = ({
  isPublic,
  slugOrId,
}: {
  isPublic: boolean;
  slugOrId: string;
}) => (
  <button
    className="guide-btn"
    onClick={async () => {
      const url = `${window.location.origin}${brandGuidePath(slugOrId)}`;
      try {
        await navigator.clipboard.writeText(url);
        if (isPublic) {
          toast.success("Link copied");
        } else {
          toast.warning(
            "Link copied. The guide isn't public yet: turn on the public link so people can open it."
          );
        }
      } catch {
        toast.error(`Couldn't copy. The link is ${url}`);
      }
    }}
    title="Copy the link to this brand guide, to send"
    type="button"
  >
    <Link2 aria-hidden size={14} /> Copy link
  </button>
);

/** The bar's buttons: everything for the admin; posts, Print and DESIGN.md for a client. */
export function GuideBarActions({
  authed,
  client = false,
  hasPages,
  hasPosts,
  kit,
  onSaved,
  signedIn = false,
  slug,
}: {
  authed: boolean;
  /** In the client area: no public link to copy, as there may be none. */
  client?: boolean;
  hasPages: boolean;
  hasPosts: boolean;
  kit: BrandKit;
  onSaved: () => Promise<unknown>;
  /** Signed in on the client view: posts open the editor, and a way back. */
  signedIn?: boolean;
  slug: string | undefined;
}) {
  const [writing, setWriting] = useState(false);
  // A client sees what's theirs to use: the posts, DESIGN.md and Print.
  const link = (
    <CopyLinkButton
      isPublic={kit.doc.publicGuide === true}
      slugOrId={slug ?? kit.id}
    />
  );
  if (!authed) {
    return (
      <>
        {!client && link}
        {signedIn ? (
          <Link
            className="guide-btn"
            title="Back to the guide with its editing tools"
            to={adminGuidePath(slug ?? kit.id)}
          >
            <PenLine aria-hidden size={14} /> Edit guide
          </Link>
        ) : null}
        {signedIn ? (
          <Link
            className="guide-btn"
            title="Every social post, to change its words, platform and picture"
            to={brandSocialPath(slug ?? kit.id)}
          >
            <Megaphone aria-hidden size={14} /> Social posts
          </Link>
        ) : null}
        {hasPosts && !signedIn ? (
          <a
            className="guide-btn"
            href="#social-posts"
            title="The brand's social posts, as each platform shows them"
          >
            <Megaphone aria-hidden size={14} /> Social posts
          </a>
        ) : null}
        <PrintButton />
        <DesignMdButton
          guideFor={client ? "client" : "public"}
          kitId={kit.id}
        />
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
      {link}
      <a
        className="guide-btn"
        href={brandGuidePath(slug ?? kit.id)}
        rel="noopener"
        target="_blank"
        title="Opens the public link in a new tab, as a client sees it"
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
      <DesignMdButton guideFor="admin" kitId={kit.id} />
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
