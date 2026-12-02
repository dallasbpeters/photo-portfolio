import { ExternalLink } from "lucide-react";
import type { CSSProperties } from "react";
import { useState } from "react";
import { toast } from "sonner";
import { bindPage, type CmsContent } from "../../../config/cmsBinding.js";
import type { PageDesign } from "../../../config/pageDesign.js";
import { renderSitePage } from "../../sites/renderSitePage";

/**
 * Opens the page in a new browser tab, drawn as it publishes (the same HTML
 * as Export site): full width, with its components' transitions, effects
 * and interactions playing, and its CMS content filled in (a collection's
 * page shows its first published item). Links to other pages stay put.
 */

const filled = (page: PageDesign, content: CmsContent | null): PageDesign => {
  if (!(page.cms && content)) {
    return page;
  }
  const of = page.cms.pageOf;
  const item = of
    ? (content.items.find(
        (i) => i.collectionId === of && i.status === "published"
      ) ?? null)
    : null;
  return bindPage(page, content, item);
};
export function PageBrowserPreview({
  content,
  page,
  paletteStyle,
  title,
}: {
  content: CmsContent | null;
  page: PageDesign;
  paletteStyle: CSSProperties;
  title: string;
}) {
  const [busy, setBusy] = useState(false);
  const open = async () => {
    // Opened now, while the click still counts, so no pop-up blocker stops it.
    const tab = window.open("", "_blank");
    if (!tab) {
      toast.error(
        "Your browser blocked the new tab. Allow pop-ups and try again."
      );
      return;
    }
    tab.document.title = "Drawing the page…";
    setBusy(true);
    try {
      const html = await renderSitePage(
        {
          ...filled(page, content),
          route: page.route ?? {
            description: "",
            home: false,
            slug: "preview",
            title,
          },
        },
        { pageHref: () => "#", paletteStyle, siteName: "" }
      );
      const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
      tab.location.href = url;
      // The tab has loaded it by then; the address stays valid while open.
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (error) {
      tab.close();
      toast.error(
        error instanceof Error ? error.message : "Couldn't draw the page"
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <button
      className="page-builder__button"
      disabled={busy}
      onClick={() => void open()}
      title="Open this page in a new browser tab, as it publishes"
      type="button"
    >
      <ExternalLink size={15} />
      {busy ? "Opening…" : "Open in browser"}
    </button>
  );
}
