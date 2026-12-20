import { ExternalLink } from "lucide-react";
import type { CSSProperties } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { bindPage, type CmsContent } from "../../../config/cmsBinding.js";
import { hasCmsLinks } from "../../../config/cmsLinks.js";
import type { PageDesign } from "../../../config/pageDesign.js";
import { renderSitePage } from "../../sites/renderSitePage";
import { previewPageHref } from "./cms/cmsPreview";

/**
 * Opens the page in a new browser tab, drawn as it publishes (the same HTML
 * as Export site): full width, with its components' transitions, effects
 * and interactions playing, and its CMS content filled in (a collection's
 * page shows its first published item). Links to other pages stay put.
 *
 * It is a plain link to /page-preview.html on the site, which asks this
 * button for the page over a BroadcastChannel (see that file). A real
 * address opens everywhere: no pop-up blocker stops it, and the desktop app
 * keeps it in the app, where a blob address went to the system browser and
 * found nothing.
 */

export const PREVIEW_CHANNEL = "page-preview";
export const PREVIEW_PATH = "/page-preview.html";

const filled = (page: PageDesign, content: CmsContent | null): PageDesign => {
  if (!((page.cms || hasCmsLinks(page)) && content)) {
    return page;
  }
  const of = page.cms?.pageOf;
  const item = of
    ? (content.items.find(
        (i) => i.collectionId === of && i.status === "published"
      ) ?? null)
    : null;
  return bindPage(page, content, item, { pageHref: previewPageHref(page) });
};

interface Props {
  content: CmsContent | null;
  page: PageDesign;
  paletteStyle: CSSProperties;
  /** The kit's body typeface, for section words (renderSitePage). */
  textFontRef?: string | null;
  title: string;
}

const draw = ({ content, page, paletteStyle, textFontRef, title }: Props) =>
  renderSitePage(
    {
      ...filled(page, content),
      route: page.route ?? {
        description: "",
        home: false,
        slug: "preview",
        title,
      },
    },
    {
      pageHref: previewPageHref(page),
      paletteStyle,
      quickPreview: true,
      siteName: "",
      textFontRef,
    }
  );

export function PageBrowserPreview(props: Props) {
  const [id] = useState(() => crypto.randomUUID());
  // The tab may ask after more edits: it is drawn from the latest props.
  const latest = useRef(props);
  latest.current = props;
  const cached = useRef<{ key: string; html: Promise<string> } | null>(null);
  const prepare = useCallback(() => {
    const source = latest.current;
    const key = JSON.stringify([
      source.page,
      source.content,
      source.paletteStyle,
      source.title,
      source.textFontRef,
    ]);
    if (cached.current?.key === key) {
      return cached.current.html;
    }
    const html = draw(source);
    cached.current = { html, key };
    html.catch(() => {
      if (cached.current?.html === html) {
        cached.current = null;
      }
    });
    return html;
  }, []);
  useEffect(() => {
    const channel = new BroadcastChannel(PREVIEW_CHANNEL);
    channel.onmessage = async (event: MessageEvent) => {
      if (event.data?.type !== "ask" || event.data.id !== id) {
        return;
      }
      try {
        const html = await prepare();
        channel.postMessage({ html, id, type: "page" });
      } catch (error) {
        channel.postMessage({
          id,
          message: error instanceof Error ? error.message : "unknown error",
          type: "error",
        });
      }
    };
    return () => channel.close();
  }, [id, prepare]);
  return (
    <a
      className="page-builder__button"
      href={`${PREVIEW_PATH}#${id}`}
      onFocus={() => void prepare()}
      onPointerDown={() => void prepare()}
      onPointerEnter={() => void prepare()}
      rel="noopener"
      target="_blank"
      title="Open this page in a new browser tab, as it publishes"
    >
      <ExternalLink size={15} />
      Open in browser
    </a>
  );
}
