import type { PageInteractions } from "../../config/pageInteractions.js";
import {
  BREAKPOINT_BELOW,
  type Breakpoint,
  type PageRoute,
} from "../../config/pageRoute.js";
import { startCanvasVariants } from "../boards/components/canvasVariantPlayer";
import {
  MOTION_CSS,
  runInstanceMotion,
} from "../boards/components/instanceMotion";
import effectsCss from "../components/review/ConceptEffects.css?raw";
import { observeCanvasArtwork } from "../components/review/observeCanvasArtwork";
import {
  INTERACTION_CSS,
  pageInteractionsScript,
} from "../components/review/pageInteractions";
import { runScrollEffects } from "../components/review/scrollEffects";
import { siteStatesScript } from "../components/review/siteStates";
import { runCmsTabs } from "./cmsTabs";
import {
  PAGE_MODULE_MARKUP,
  pageModuleHead,
  pageModuleScript,
} from "./framerPagePlayback";
import { runNavInset } from "./navInset";
import { runPanelToggles } from "./panelToggle";
import { runSky } from "./skyRuntime";
import { runStory } from "./storyRuntime";
import { bindVideoPlayer } from "./videoRuntime";

/** One layout of a page, already drawn to markup. */
export interface LayoutMarkup {
  breakpoint: Breakpoint;
  html: string;
}

export interface SiteDocumentInput {
  /** The page's background, painted past the page's edges. */
  background: string;
  /** The rules the page uses, collected from the editor (collectCss.ts). */
  css: string;
  /** The caller supplies the opaque iframe for the editor's inline preview. */
  inlinePreview?: boolean;
  /** What the page's layers do when used (config/pageInteractions.ts). */
  interactions?: PageInteractions;
  layouts: LayoutMarkup[];
  /** An app shell's top bars, the sections start under (pageNavInset.ts). */
  navBarIds?: string[];
  /** Side navs the sections make room for (config/pageNavInset.ts). */
  navIds?: string[];
  /** The canvas is only a side nav: it stays in view beside the sections. */
  navShell?: boolean;
  route: PageRoute;
  sectionParts?: { hero: string; content: string };
  /** The site's name, shown after the page title. */
  siteName: string;
  /** Cross-origin stylesheets (font services) the page links to. */
  stylesheets: string[];
}

const AMP = /&/g;
const LT = /</g;
const GT = />/g;
const QUOTE = /"/g;
const STYLE_CLOSE = /<\/style/gi;

export const escapeHtml = (value: string): string =>
  value
    .replace(AMP, "&amp;")
    .replace(LT, "&lt;")
    .replace(GT, "&gt;")
    .replace(QUOTE, "&quot;");

/** Only one layout shows at a time; the others stay out of the way. */
const layoutCss = (): string => {
  const { phone, tablet } = BREAKPOINT_BELOW;
  return [
    ".site-layout{display:none}",
    `@media (min-width:${tablet}px){.site-layout--desktop{display:block}}`,
    `@media (min-width:${phone}px) and (max-width:${tablet - 0.02}px){.site-layout--tablet{display:block}}`,
    `@media (max-width:${phone - 0.02}px){.site-layout--phone{display:block}}`,
    ".site-layout .page-design__viewport{position:relative;width:100%;overflow:hidden}",
    ".site-layout .page-design__sheet{position:absolute;top:0;left:0}",
    ".page-design__link{display:contents;color:inherit;text-decoration:none}",
    ".concept-states__variant[hidden]{display:none}",
  ].join("\n");
};

/**
 * Scales the showing layout to the window, the way the editor fits a page to
 * its panel. A few lines rather than the app: a published page carries no
 * framework.
 */
/**
 * The hero lets clicks through to the canvas under it (PageSectionsView.css),
 * but on the page its words and slot take them, so they can be selected and
 * used. Here, not in the stylesheet: the wrap is added after the CSS is
 * collected, so a rule naming it would never be kept.
 */
const HERO_CSS =
  ".site-hero-wrap .site-section__copy,.site-hero-wrap .site-section__slot{pointer-events:auto}";
/** Measures a docked side nav on the live page, so sections clear it. */
const navInsetScript = (input: SiteDocumentInput) =>
  input.sectionParts && input.navIds?.length
    ? `\n<script>(${runNavInset.toString()})(document,${JSON.stringify(input.navIds)},document.documentElement,${JSON.stringify(input.navBarIds ?? [])});</script>`
    : "";

/**
 * An app shell (config/pageNavInset.ts isNavShell): on a desktop window the
 * canvas is a sidebar one window tall that stays put, and the sections start
 * at the top beside it. Only the nav takes clicks; the rest of the canvas is
 * see-through.
 */
const SHELL_CSS = `@media (min-width:${BREAKPOINT_BELOW.tablet}px){.site-hero-wrap[data-nav-shell]{position:sticky!important;top:0;z-index:2;height:100vh;margin-bottom:-100vh;overflow:hidden;pointer-events:none}.site-hero-wrap[data-nav-shell] .page-design__sheet{background:transparent!important}.site-hero-wrap[data-nav-shell] [data-page-layer]{pointer-events:auto}.site-hero-wrap[data-nav-shell] [data-side-panel]{height:var(--page-shell-height,auto);align-self:start}.site-hero-wrap[data-nav-shell] .page-design__component:not([data-side-panel]){align-self:start}.site-hero-wrap[data-nav-shell] [data-side-panel]>.concept-flex-item,.site-hero-wrap[data-nav-shell] [data-side-panel] .concept-panel:not(.concept-panel .concept-panel),.site-hero-wrap[data-nav-shell] [data-side-panel] .concept-panel:not(.concept-panel .concept-panel)>.concept-panel__inner,.site-hero-wrap[data-nav-shell] [data-side-panel] .concept-panel:not(.concept-panel .concept-panel)>.concept-panel__inner>.concept-panel__surface{box-sizing:border-box;height:100%}.site-hero-wrap[data-nav-shell]+*>.site-section:first-of-type,.site-hero-wrap[data-nav-shell]+*>.site-story:first-of-type{margin-block-start:var(--page-shell-top,0px)}.site-hero-wrap[data-nav-shell]+*>.site-section:not([data-padding="spacious"],[data-padding="none"],[data-padding="compact"]){min-height:0;padding:clamp(1.25rem,3%,2.5rem)}.site-hero-wrap[data-nav-shell]::before{content:"";position:absolute;inset:0 0 auto var(--page-nav-open,0px);height:var(--page-shell-top,0px);background:var(--page-shell-ground,transparent)}}`;

/** Tabs that filter a CMS list, on a page that has them (cmsTabs.ts). */
const cmsTabsScript = (input: SiteDocumentInput) =>
  [
    ...input.layouts.map((layout) => layout.html),
    input.sectionParts?.hero ?? "",
    input.sectionParts?.content ?? "",
  ].some((html) => html.includes("data-cms-filters"))
    ? `\n<style>.concept-flex-item[hidden]{display:none}</style><script>(${runCmsTabs.toString()})(document);</script>`
    : "";

const shellMark = (input: SiteDocumentInput) =>
  input.navShell ? " data-nav-shell" : "";

/** Side panels' fold buttons, on a page that has one (panelToggle.ts). */
/**
 * A folded side panel's rules (PageDesignView.css, ConceptElements.css). Here,
 * not collected: the page is drawn open, so collectCss keeps no rule that
 * only matches it folded.
 */
const PANEL_CSS = `.page-design__component[data-side-panel]:has(.concept-panel[data-closed]:not(.concept-panel .concept-panel)){width:max-content}.page-design__component[data-side-panel] .concept-panel[data-closed]>.concept-panel__inner{max-width:0;contain:inline-size;overflow:clip}.concept-panel__trigger[aria-expanded="false"]+[inert] :is(button,[role="img"]) svg:first-of-type,.concept-panel__trigger[aria-expanded="false"]+[inert] .concept-panel__chevron{rotate:180deg}`;

const panelScript = (input: SiteDocumentInput) =>
  [
    ...input.layouts.map((layout) => layout.html),
    input.sectionParts?.hero ?? "",
    input.sectionParts?.content ?? "",
  ].some((html) => html.includes("concept-panel__trigger"))
    ? `\n<style>${PANEL_CSS}</style><script>(${runPanelToggles.toString()})(document);</script>`
    : "";

const heroCss = (input: { navShell?: boolean; sectionParts?: unknown }) =>
  (input.sectionParts ? `\n${HERO_CSS}` : "") +
  (input.sectionParts && input.navShell ? `\n${SHELL_CSS}` : "");
const FIT_SCRIPT = `(()=>{const need=v=>{const s=v.querySelector(".page-design__sheet"),w0=v.closest(".site-hero-wrap"),h=w0?.querySelector(".site-section--hero"),c=h?.querySelector(".site-section__copy"),k=v.clientWidth/(Number(s?.dataset.pageWidth)||1);let n=(s?.offsetHeight||0)*k;if(c&&v.clientHeight){const st=getComputedStyle(h),words=c.offsetHeight+parseFloat(st.paddingTop)+parseFloat(st.paddingBottom),below=1-Math.min(.9,h.offsetTop/w0.clientHeight);n=Math.max(n,Math.ceil(words/below))}return n},fit=v=>{const s=v.querySelector(".page-design__sheet"),w=Number(s?.dataset.pageWidth);if(w>0&&v.clientWidth){s.style.transform="scale("+v.clientWidth/w+")";v.style.minHeight="";const n=need(v);if(n>v.clientHeight+1)v.style.minHeight=n+"px"}};const views=document.querySelectorAll(".site-layout .page-design__viewport");if("ResizeObserver"in window){const observer=new ResizeObserver(entries=>entries.forEach(entry=>fit(entry.target)));views.forEach(v=>observer.observe(v))}else{addEventListener("resize",()=>views.forEach(fit))}views.forEach(fit)})();`;

/**
 * Plays appear effects (config/conceptEffects.ts): at once for "load", else
 * when the layer first scrolls into view, then marks it done so hover and
 * press keep their own timing. The builder does the same in useAppear.ts.
 */
const APPEAR_SCRIPT = `(()=>{const t=(e,n)=>parseFloat(getComputedStyle(e).getPropertyValue(n))||0,show=e=>requestAnimationFrame(()=>{e.setAttribute("data-fx-shown","");setTimeout(()=>e.setAttribute("data-fx-done",""),t(e,"--fx-appear-dur")+t(e,"--fx-appear-delay"))}),io="IntersectionObserver"in window?new IntersectionObserver(es=>{for(const x of es)if(x.isIntersecting){io.unobserve(x.target);show(x.target)}},{threshold:.15}):null;for(const e of document.querySelectorAll("[data-fx-appear]")){if(e.dataset.fxAppear==="load"||!io)show(e);else io.observe(e)}})();`;

function scrollToSection(event: MouseEvent) {
  const link =
    event.target instanceof Element ? event.target.closest("a[href]") : null;
  const href = link?.getAttribute("href");
  if (
    !href?.startsWith("#") ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    event.altKey
  ) {
    return;
  }
  const target = document.getElementById(href.slice(1));
  if (target?.matches(".site-section")) {
    event.preventDefault();
    const close = link
      ?.closest(".stm-dialog")
      ?.querySelector<HTMLButtonElement>(".stm-close");
    const scroll = () =>
      target.scrollIntoView({ behavior: "instant", block: "start" });
    if (!close) {
      scroll();
      return;
    }
    // Stage Menu scales the entire document. Its animated coordinates are
    // unsuitable for navigation until the original page geometry is restored.
    event.stopPropagation();
    const main = document.getElementById("main");
    const deadline = performance.now() + 4000;
    close.click();
    const afterClose = () => {
      if (
        (main?.style.transform || close.isConnected) &&
        performance.now() < deadline
      ) {
        requestAnimationFrame(afterClose);
        return;
      }
      requestAnimationFrame(scroll);
    };
    requestAnimationFrame(afterClose);
  }
}

/** Whether a component runs over the whole page: a layer, or a Stage header. */
const usesPageModules = (input: {
  layouts: LayoutMarkup[];
  sectionParts?: { hero: string };
}) =>
  input.layouts.some((layout) => layout.html.includes(PAGE_MODULE_MARKUP)) ||
  Boolean(input.sectionParts?.hero.includes(PAGE_MODULE_MARKUP));

const playbackHead = (pageModules: boolean, inlinePreview?: boolean) =>
  `${pageModules ? pageModuleHead : ""}${pageModules && !inlinePreview ? '<base target="_parent">' : ""}${inlinePreview ? "<style>.site-layout{display:block!important}</style>" : ""}`;

/** Story sections' particle fields (storyRuntime.ts), started on the page. */
const storyScript = (body: string) =>
  body.includes("data-story=")
    ? `\n<script>document.querySelectorAll(".site-story[data-story]").forEach((el)=>(${runStory.toString()})(el));</script>`
    : "";

/** Video items' players (videoRuntime.ts), started on the page. */
const videoScript = (body: string) =>
  body.includes("data-video-play")
    ? `\n<script>document.querySelectorAll(".concept-video").forEach((el)=>(${bindVideoPlayer.toString()})(el));</script>`
    : "";

/** A Sky section's clouds (skyRuntime.ts), started on the page. */
const skyScript = (body: string) =>
  body.includes("data-sky=")
    ? `\n<script>document.querySelectorAll(".site-sky[data-sky]").forEach((el)=>(${runSky.toString()})(el));</script>`
    : "";

/** A whole page of the site as one self-contained HTML file. */
export const siteDocument = (input: SiteDocumentInput): string => {
  const title = [input.route.title, input.siteName].filter(Boolean).join(" · ");
  const head = [
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${escapeHtml(title || input.route.slug)}</title>`,
    input.route.description
      ? `<meta name="description" content="${escapeHtml(input.route.description)}">`
      : "",
    `<meta property="og:title" content="${escapeHtml(title || input.route.slug)}">`,
    input.route.description
      ? `<meta property="og:description" content="${escapeHtml(input.route.description)}">`
      : "",
    ...input.stylesheets.map(
      (href) => `<link rel="stylesheet" href="${escapeHtml(href)}">`
    ),
    `<style>${`${input.css}\n${layoutCss()}${input.interactions ? `\n${INTERACTION_CSS}` : ""}\nhtml,body{margin:0;background:${input.background}}html{--page-shell-ground:${input.background}}${heroCss(input)}`.replace(STYLE_CLOSE, "<\\/style")}</style>`,
  ].filter(Boolean);
  let body = input.layouts
    .map(
      (layout) =>
        `<div class="site-layout site-layout--${layout.breakpoint}">${layout.html}</div>`
    )
    .join("\n");
  if (input.sectionParts) {
    body = `<div class="site-hero-wrap"${shellMark(input)} style="position:relative">${body}${input.sectionParts.hero}</div>${input.sectionParts.content}`;
  }
  const pageModules = usesPageModules(input);
  if (pageModules) {
    body = `<main id="main"><div data-framer-root data-framer-page-content-wrapper>${body}</div></main>`;
  }
  // Effects need their rules whole: hover, press and the appear states are
  // not in the drawn markup for the CSS collector to see.
  const effects = body.includes("data-fx")
    ? {
        css: `<style>${effectsCss.replace(STYLE_CLOSE, "<\\/style")}</style>`,
        script: `\n<script>${APPEAR_SCRIPT}</script>${
          body.includes("data-fx-scroll")
            ? `\n<script>(${runScrollEffects.toString()})(document,window);</script>`
            : ""
        }`,
      }
    : { css: "", script: "" };
  const story = storyScript(body) + skyScript(body) + videoScript(body);
  // Component variants with triggers (ComponentStateView.tsx), then the
  // page's interactions, which may ask those components to move.
  const artwork = body.includes("data-artwork-width")
    ? `\n<script>document.querySelectorAll("[data-artwork-width]").forEach(${observeCanvasArtwork.toString()});</script>`
    : "";
  const states = body.includes("data-states")
    ? `\n<script>${siteStatesScript()}</script>`
    : "";
  // Canvas components' transitions between states (instanceMotion.ts).
  const motion = body.includes("data-motion")
    ? {
        css: `\n<style>${MOTION_CSS.replace(STYLE_CLOSE, "<\\/style")}</style>`,
        script: `\n<script>(${runInstanceMotion.toString()})(document,window);document.querySelectorAll("[data-motion-variants]").forEach(${startCanvasVariants.toString()});</script>`,
      }
    : { css: "", script: "" };
  const interactions = input.interactions
    ? `\n<script>${pageInteractionsScript(input.interactions)}</script>`
    : "";
  const html = `<!doctype html>\n<html lang="en">\n<head>\n${playbackHead(pageModules, input.inlinePreview)}${head.join("\n")}${effects.css ? `\n${effects.css}` : ""}${motion.css}\n</head>\n<body>\n${body}\n<script>${FIT_SCRIPT}</script>${input.sectionParts ? `<script>document.addEventListener("click",${scrollToSection.toString()},true);</script>` : ""}${artwork}${story}${effects.script}${motion.script}${states}${interactions}${navInsetScript(input)}${panelScript(input)}${cmsTabsScript(input)}${pageModules ? pageModuleScript : ""}\n</body>\n</html>\n`;
  if (!pageModules || input.inlinePreview) {
    return html;
  }
  // Remote modules can operate on the rendered site, never the host origin.
  const meta = head.filter(
    (tag) => tag.startsWith("<meta") || tag.startsWith("<title")
  );
  return `<!doctype html><html lang="en"><head>${meta.join("\n")}<style>html,body{margin:0}iframe{display:block;border:0;width:100%;height:100dvh}</style></head><body><iframe allow="webgpu *" title="${escapeHtml(title || input.route.slug)}" sandbox="allow-scripts allow-popups allow-top-navigation-by-user-activation" srcdoc="${escapeHtml(html)}"></iframe></body></html>`;
};
