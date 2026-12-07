import type { CSSProperties } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { interactionsFor } from "../../config/componentInteractions.js";
import { conceptFontStack } from "../../config/conceptFont.js";
import { stepsOf } from "../../config/conceptSteps.js";
import { type PageDesign, pageAt } from "../../config/pageDesign.js";
import {
  dockedNavIds,
  isNavShell,
  shellBarIds,
} from "../../config/pageNavInset.js";
import {
  type Breakpoint,
  hrefOf,
  isExternal,
  NARROW_BREAKPOINTS,
  type PageRoute,
} from "../../config/pageRoute.js";
import type { FontId } from "../../config/theme.js";
import { PageSectionsView } from "../boards/pages/PageSectionsView";
import { PageSheet } from "../boards/pages/PageSheet";
import { SiteMarkupContext } from "../components/review/siteStates";
import { prepareSlotMarkup } from "../components/review/stageCardMarkup";
import { loadFont } from "../theme/fonts";
import { loadFontRefReady } from "../theme/remoteFonts";
import { collectCss } from "./collectCss";
import { type LayoutMarkup, siteDocument } from "./siteDocument";

export interface RenderSitePageOptions {
  inlinePreview?: boolean;
  /** How a page of the site is addressed from another (sitePaths.ts). */
  pageHref: (slug: string) => string;
  /** The brand palette's custom properties, as the editor sets them. */
  paletteStyle?: CSSProperties;
  quickPreview?: boolean;
  siteName: string;
  /**
   * The kit's body typeface (conceptDefaults.ts kitTextFontRef): section
   * words with no font of their own read in it, as on the canvas. The page's
   * own font when there is none.
   */
  textFontRef?: string | null;
}

const BREAKPOINTS: Breakpoint[] = ["desktop", ...NARROW_BREAKPOINTS];

/** The page's first step at one width, as static markup. */
export const layoutMarkup = (
  page: PageDesign,
  breakpoint: Breakpoint,
  options: Pick<RenderSitePageOptions, "pageHref" | "paletteStyle">
): string => {
  const laid = pageAt(page, breakpoint);
  const [step] = stepsOf(laid.concept);
  const linkOf = (id: string) => {
    const link = page.links?.[id];
    return link
      ? { external: isExternal(link), href: hrefOf(link, options.pageHref) }
      : null;
  };
  return renderToStaticMarkup(
    <SiteMarkupContext.Provider value>
      <div className="page-design" style={options.paletteStyle}>
        <div
          className="page-design__viewport"
          style={{ aspectRatio: `${laid.width} / ${laid.height}` }}
        >
          <PageSheet
            interactions={interactionsFor(laid)}
            linkOf={linkOf}
            page={laid}
            step={step}
          />
        </div>
      </div>
    </SiteMarkupContext.Provider>
  );
};

const loadPageFont = async (page: PageDesign): Promise<void> => {
  const { fontFamily, fontId, fontRef } = page.concept;
  if (fontFamily === "brand" && fontRef) {
    await loadFontRefReady(fontRef);
  } else if (fontFamily === "app" && fontId) {
    await loadFont(fontId as FontId);
  }
};

/**
 * One page of the site as a self-contained HTML file: every layout drawn,
 * the CSS they use lifted from the running app, links resolved. Runs in the
 * browser, where the app's styles and fonts already are; the result is
 * plain text that any host can serve.
 */
export async function renderSitePage(
  page: PageDesign & { route: PageRoute },
  options: RenderSitePageOptions
): Promise<string> {
  // Slots are drawn before the page: a render can't run inside another.
  prepareSlotMarkup(page);
  const fonts = Promise.all([
    loadPageFont(page),
    options.textFontRef ? loadFontRefReady(options.textFontRef) : null,
  ]).catch(() => undefined);
  const preview = options.quickPreview || options.inlinePreview;
  if (!preview) {
    await fonts;
  }
  const breakpoints: Breakpoint[] = options.inlinePreview
    ? ["desktop"]
    : BREAKPOINTS;
  const layouts: LayoutMarkup[] = breakpoints.map((breakpoint) => ({
    breakpoint,
    html: layoutMarkup(page, breakpoint, options),
  }));
  const sectionStyle = {
    ...options.paletteStyle,
    color: page.concept.color,
    fontFamily: options.textFontRef
      ? conceptFontStack("brand", options.textFontRef)
      : conceptFontStack(
          page.concept.fontFamily,
          page.concept.fontRef,
          page.concept.fontId
        ),
  };
  const sectionParts = page.sections?.length
    ? {
        content: renderToStaticMarkup(
          // The site's markup: a Sky becomes the page's background here.
          <SiteMarkupContext.Provider value>
            <div
              style={{ ...sectionStyle, background: page.concept.background }}
            >
              <PageSectionsView sections={page.sections} />
            </div>
          </SiteMarkupContext.Provider>
        ),
        // In the site's markup: a Stage header becomes the page module
        // that runs it over the published page.
        hero: renderToStaticMarkup(
          <SiteMarkupContext.Provider value>
            <div style={{ ...sectionStyle, display: "contents" }}>
              <PageSectionsView hero sections={page.sections} />
            </div>
          </SiteMarkupContext.Provider>
        ),
      }
    : undefined;
  const host = document.createElement("div");
  host.inert = true;
  host.style.cssText =
    "position:fixed;top:0;left:0;pointer-events:none;opacity:0;z-index:-1";
  const template = document.createElement("template");
  template.innerHTML =
    layouts.map((layout) => layout.html).join("") +
    (sectionParts ? sectionParts.hero + sectionParts.content : "");
  for (const frame of template.content.querySelectorAll("iframe")) {
    frame.removeAttribute("srcdoc");
    frame.removeAttribute("src");
  }
  host.append(template.content);
  (document.querySelector("[data-board-palette]") ?? document.body).append(
    host
  );
  try {
    if (!preview) {
      await document.fonts.ready;
    }
    const { css, stylesheets } = collectCss(host);
    return siteDocument({
      background: page.concept.background,
      css,
      inlinePreview: options.inlinePreview,
      interactions: interactionsFor(page),
      layouts,
      navBarIds: shellBarIds(page),
      navIds: dockedNavIds(page),
      navShell: isNavShell(page),
      route: page.route,
      sectionParts,
      siteName: options.siteName,
      stylesheets,
    });
  } finally {
    host.remove();
  }
}
