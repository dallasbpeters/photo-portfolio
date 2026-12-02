import { ExternalLink } from "lucide-react";
import type { CSSProperties, MouseEvent } from "react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { bindPage, type CmsContent } from "../../../config/cmsBinding.js";
import type { PageDesign } from "../../../config/pageDesign.js";
import { renderSitePage } from "../../sites/renderSitePage";

/**
 * Opens the page in a new browser tab, drawn as it publishes (the same HTML
 * as Export site): full width, with its components' transitions, effects
 * and interactions playing, and its CMS content filled in (a collection's
 * page shows its first published item). Links to other pages stay put.
 *
 * It is a real link to the drawn page, drawn as the pointer or focus
 * reaches it: browsers that block every scripted tab still open a link.
 * Clicked before the drawing is done, it opens the tab by script instead.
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

interface Drawn {
  content: CmsContent | null;
  page: PageDesign;
  url: string;
}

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
  const [drawn, setDrawn] = useState<Drawn | null>(null);
  const drawing = useRef<PageDesign | null>(null);
  const current = drawn?.page === page && drawn.content === content;
  // A drawing is let go when a newer one replaces it, or the button goes.
  useEffect(() => {
    const url = drawn?.url;
    return () => {
      if (url) {
        URL.revokeObjectURL(url);
      }
    };
  }, [drawn?.url]);
  const draw = async () => {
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
    return URL.createObjectURL(new Blob([html], { type: "text/html" }));
  };
  const prepare = async () => {
    if (current || drawing.current === page) {
      return;
    }
    drawing.current = page;
    try {
      const url = await draw();
      setDrawn({ content, page, url });
    } catch {
      // Drawn again on click, where a failure is reported.
    } finally {
      drawing.current = null;
    }
  };
  const openByScript = async () => {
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
      const url = await draw();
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
  const onClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (current) {
      return;
    }
    event.preventDefault();
    if (!busy) {
      void openByScript();
    }
  };
  return (
    <a
      aria-disabled={busy || undefined}
      className="page-builder__button"
      href={current ? drawn.url : "#"}
      onClick={onClick}
      onFocus={() => void prepare()}
      onPointerEnter={() => void prepare()}
      rel="noopener"
      target="_blank"
      title="Open this page in a new browser tab, as it publishes"
    >
      <ExternalLink size={15} />
      {busy ? "Opening…" : "Open in browser"}
    </a>
  );
}
