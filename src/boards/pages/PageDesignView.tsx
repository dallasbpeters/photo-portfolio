import {
  type CSSProperties,
  memo,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { interactionsFor } from "../../../config/componentInteractions.js";
import { kitTextFontRef } from "../../../config/conceptDefaults.js";
import { conceptFontStack } from "../../../config/conceptFont.js";
import { stepsOf } from "../../../config/conceptSteps.js";
import { styledPage } from "../../../config/kitStyledPage.js";
import type { PageDesign } from "../../../config/pageDesign.js";
import {
  dockedNavIds,
  isNavShell,
  shellBarIds,
} from "../../../config/pageNavInset.js";
import { fillCss } from "../../../config/pageSectionStyle.js";
import type { PageContentSection } from "../../../config/pageSections.js";
import { skyLookOf } from "../../../config/pageSky.js";
import { paletteProperties } from "../../../config/paletteBinding.js";
import { useSequencePlayer } from "../../components/review/conceptSequence";
import { runPageInteractions } from "../../components/review/pageInteractions";
import { ElementPickContext } from "../../components/review/pageLayers";
import { runScrollEffects } from "../../components/review/scrollEffects";
import { useConceptFont } from "../../components/review/useConceptFont";
import { runCmsTabs } from "../../sites/cmsTabs";
import { runNavInset } from "../../sites/navInset";
import { useActiveBrand } from "../brand/ActiveBrand";
import { PageSelect } from "./PageFields";
import { PageSectionsView } from "./PageSectionsView";
import { PageSheet } from "./PageSheet";
import { PageView as ViewContext, viewOfWidth } from "./pageView";
import "./PageDesignView.css";

/**
 * The canvas's frame: a fitted thumbnail keeps the page's own; otherwise it
 * grows for its rows and hero. Under a nav-only canvas (shell) the sections
 * start at its top.
 */
const viewportStyle = (at: {
  drawn: number;
  fitToBounds?: boolean;
  heroNeed: number;
  page: number;
  shell: boolean;
  width: number;
}): CSSProperties => ({
  height: at.fitToBounds ? at.page : Math.max(at.page, at.drawn, at.heroNeed),
  ...(at.shell ? { marginBottom: -Math.max(at.page, at.drawn) } : {}),
  ...(at.fitToBounds ? { width: at.width } : {}),
});

/** The kit's body face as a font stack, or none to inherit. */
const textStack = (ref: string | null) =>
  ref ? conceptFontStack("brand", ref) : undefined;

/**
 * How tall the page must be, in screen pixels, for the hero's words to fit:
 * the hero starts some way down (15%, or the top once laid out) and fills
 * the rest, so the page is its words' height over the share left to them.
 */
export const heroHeightNeeded = (hero: HTMLElement): number => {
  const page = hero.parentElement?.clientHeight ?? 0;
  // The words' own height with the hero's padding, not the hero's box,
  // which grows with the page and would keep it tall once grown.
  const copy = hero.querySelector<HTMLElement>(".site-section__copy");
  const style = getComputedStyle(hero);
  const words = copy
    ? copy.offsetHeight +
      Number.parseFloat(style.paddingTop) +
      Number.parseFloat(style.paddingBottom)
    : 0;
  if (!(page && words)) {
    return 0;
  }
  const below = 1 - Math.min(0.9, hero.offsetTop / page);
  return Math.ceil(words / below);
};

/** A page whose canvas lets the sky show through, as it does on the site. */
const clearSheet = (page: PageDesign): PageDesign => ({
  ...page,
  concept: { ...page.concept, background: "transparent" },
});

/**
 * Under a Sky section: the sky behind the page's first screen, and below it
 * the sky's own ground (its fill, or its bottom color), never the page's.
 */
const skyGround = (sky: PageContentSection, screen: number) => {
  const look = sky.sky ? skyLookOf(sky.sky, sky.sky.time) : null;
  return {
    "--page-screen": `${screen}px`,
    background: sky.fill ? fillCss(sky.fill) : (look?.stops.at(-1) ?? ""),
  };
};

/** The same DOM and geometry in the editor, on the board, and in the review. */
export const PageDesignView = memo(function PageView({
  page: given,
  stepIndex,
  selectedChild,
  children,
  layerControl,
  fitToBounds = false,
  markIds = false,
  editing = false,
  zoom,
}: {
  children?: ReactNode;
  /** Shrink the whole page to fit its available width and height. */
  fitToBounds?: boolean;
  layerControl?: (id: string, label: string) => ReactNode;
  /** The builder: every element carries its id (PageSheet). */
  markIds?: boolean;
  /** Show authored starting states on the design surface. */
  editing?: boolean;
  page: PageDesign;
  /** Controlled while editing; absent when the viewer plays the prototype. */
  stepIndex?: number;
  selectedChild?: string | null;
  /** The builder's zoom: a fixed scale in place of fitting the width. */
  zoom?: number;
}) {
  const brand = useActiveBrand();
  const kitDoc = brand?.kits.find((k) => k.id === given.kitId)?.resolvedDoc;
  const palette = kitDoc?.palette;
  // Drawn with the kit's component styles as they are now (kitStyledPage.ts).
  const page = useMemo(
    () => styledPage(given, kitDoc?.componentStyles ?? []),
    [given, kitDoc]
  );
  // A Sky section is the page's background on the site (SkySection.tsx).
  // Drawn behind the whole page here too, so the canvas looks like the site.
  const sky = fitToBounds
    ? undefined
    : page.sections?.find((s) => s.placement === "sky" && s.sky);
  // Room for a side nav docked on the left, measured as drawn.
  const navIds = dockedNavIds(page).join(" ");
  const barIds = shellBarIds(page).join(" ");
  // biome-ignore lint/correctness/useExhaustiveDependencies: measured again when the layers or the nav change
  useLayoutEffect(() => {
    const el = holder.current;
    return el && (navIds || barIds)
      ? runNavInset(
          el,
          navIds ? navIds.split(" ") : [],
          el,
          barIds ? barIds.split(" ") : []
        )
      : undefined;
  }, [navIds, barIds, page.concept, page.grid]);
  // Tabs that filter a CMS list work on the canvas too (cmsTabs.ts).
  // biome-ignore lint/correctness/useExhaustiveDependencies: bound again when the layers or the sections change
  useEffect(() => {
    const el = holder.current;
    return el && page.cms ? runCmsTabs(el) : undefined;
  }, [page.cms, page.concept, page.sections]);
  const [at, setAt] = useState(0);
  const [fitScale, setScale] = useState(1);
  // The sheet's drawn height: the page's, or more when its rows grew.
  const [drawnHeight, setDrawnHeight] = useState(page.height);
  // A zoom draws in the same commit as the builder that set it, so the
  // builder can scroll to keep the pinch point still (pageCanvasNav.ts).
  const scale = zoom ?? fitScale;
  const holder = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const steps = stepsOf(page.concept);
  const index = Math.min(stepIndex ?? at, steps.length - 1);
  const step = steps[index];
  const playing = stepIndex === undefined;
  const last = index === steps.length - 1;
  useConceptFont(
    page.concept.fontFamily,
    page.concept.fontRef,
    page.concept.fontId
  );
  const textFont = kitTextFontRef(kitDoc);
  // Only a side nav on the canvas: it sits beside the sections, which start
  // at the top, as on the published page (siteDocument.ts SHELL_CSS).
  const shell = !fitToBounds && isNavShell(page);
  useConceptFont(textFont ? "brand" : "", textFont ?? undefined);
  // Scroll effects play when the page plays, not in an edited thumbnail,
  // and pick up layers again whenever the page's layers change.
  const { concept } = page;
  useEffect(() => {
    const el = holder.current;
    return playing && el && concept ? runScrollEffects(el, window) : undefined;
  }, [playing, concept]);
  // Interactions play in the same places, against the same drawn layers.
  const interactions = useMemo(() => interactionsFor(page), [page]);
  useEffect(() => {
    const el = holder.current;
    // Bound again whenever the layers change, as scroll effects are.
    return playing && el && concept && interactions
      ? runPageInteractions(el, interactions, window)
      : undefined;
  }, [playing, interactions, concept]);
  useSequencePlayer(sheet, step, playing && steps.length > 1, () =>
    setAt(last ? 0 : index + 1)
  );
  // The hero's words sit over the canvas; when they run past it, the page
  // grows to hold them (screen pixels, as the hero is not scaled).
  const [heroNeed, setHeroNeed] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new or changed hero is found again
  useEffect(() => {
    const el = sheet.current;
    if (!el) {
      return;
    }
    // offsetHeight ignores the sheet's scale transform: page units.
    const measure = () => {
      setDrawnHeight(el.offsetHeight);
      const hero = holder.current?.querySelector<HTMLElement>(
        ".page-design__viewport > .site-section--hero"
      );
      setHeroNeed(hero ? heroHeightNeeded(hero) : 0);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    const copy = holder.current?.querySelector(
      ".page-design__viewport > .site-section--hero .site-section__copy"
    );
    if (copy) {
      observer.observe(copy);
    }
    measure();
    return () => observer.disconnect();
  }, [page.sections]);
  useEffect(() => {
    const el = holder.current;
    if (!el) {
      return;
    }
    if (zoom) {
      return;
    }
    const fit = () => {
      const widthScale = el.clientWidth / page.width;
      const heightScale = fitToBounds ? el.clientHeight / page.height : 1;
      setScale(Math.min(1, widthScale, heightScale));
    };
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    fit();
    return () => observer.disconnect();
  }, [fitToBounds, page.height, page.width, zoom]);
  // The builder draws the page shrunk: sections read the view from here.
  return (
    <ViewContext.Provider value={editing ? viewOfWidth(page.width) : null}>
      <div
        className={[
          "page-design",
          fitToBounds ? "page-design--contained" : "",
          sky ? "page-design--sky" : "",
          shell ? "page-design--nav-shell" : "",
        ]
          .filter(Boolean)
          .join(" ")}
        ref={holder}
        style={
          {
            ...paletteProperties(palette),
            ...(page.sections?.length
              ? {
                  background: page.concept.background,
                  color: page.concept.color,
                  // Section words with no font of their own: the kit's
                  // body face, as on the published page (renderSitePage).
                  fontFamily: textStack(textFont),
                }
              : {}),
            ...(sky ? skyGround(sky, page.height * scale) : {}),
          } as CSSProperties
        }
      >
        {playing && steps.length > 1 ? (
          <nav aria-label="Prototype steps" className="page-design__navigation">
            <button
              disabled={index === 0}
              onClick={() => setAt(index - 1)}
              type="button"
            >
              Back
            </button>
            <PageSelect
              label="Prototype state"
              onChange={(id) =>
                setAt(steps.findIndex((state) => state.id === id))
              }
              options={steps.map((state, i) => ({
                label: state.caption || `State ${i + 1}`,
                value: state.id,
              }))}
              value={step?.id ?? ""}
            />
            <button onClick={() => setAt(last ? 0 : index + 1)} type="button">
              {last ? "Start over" : "Next"}
            </button>
          </nav>
        ) : null}
        <div
          className="page-design__viewport"
          style={viewportStyle({
            drawn: drawnHeight * scale,
            fitToBounds,
            heroNeed,
            page: page.height * scale,
            shell,
            width: page.width * scale,
          })}
        >
          {/* Placed layers are picked by the canvas itself, not by id. */}
          <ElementPickContext.Provider value={false}>
            <PageSheet
              editing={editing}
              interactions={interactions}
              layerControl={layerControl}
              markIds={markIds}
              page={sky ? clearSheet(page) : page}
              scale={scale}
              selectedChild={selectedChild}
              sheetRef={sheet}
              step={step}
            >
              {children}
            </PageSheet>
          </ElementPickContext.Provider>
          <PageSectionsView
            hero
            sections={page.sections}
            width={page.width * scale}
          />
        </div>
        {fitToBounds ? null : <PageSectionsView sections={page.sections} />}
      </div>
    </ViewContext.Provider>
  );
});
