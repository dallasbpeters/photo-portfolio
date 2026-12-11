import { cleanPageCms, type PageCms } from "./cmsBinding.js";
import { chapterCmsKey } from "./cmsSections.js";
import {
  cleanComponentInfo,
  type PageComponentInfo,
} from "./componentInstance.js";
import { everyElement } from "./conceptSlots.js";
import { stepsOf } from "./conceptSteps.js";
import { withBreakpointStyles } from "./pageBreakpointStyle.js";
import { cleanFrameGrid, type FrameGrid } from "./pageFrameGrid.js";
import {
  cleanInteractions,
  type PageInteractions,
} from "./pageInteractions.js";
import {
  BREAKPOINT_WIDTH,
  type Breakpoint,
  cleanBreakpoints,
  cleanLinks,
  cleanRoute,
  OFF_PAGE,
  type PageBreakpoints,
  type PageLink,
  type PageRoute,
  scaledBox,
} from "./pageRoute.js";
import { cleanPageSections, type PageContentSection } from "./pageSections.js";
import {
  cleanConcept,
  type ReviewConcept,
  type ReviewConceptElement,
} from "./reviewConcept.js";
import { sectionElementIds } from "./sectionElements.js";

export interface PageBox {
  height: number;
  width: number;
  x: number;
  y: number;
}

/** A live UI page, kept on a frame and carried intact into its review. */
export interface PageDesign {
  boxes: Record<string, PageBox>;
  /** Tablet and phone layouts, as overrides of this one (pageRoute.ts). */
  breakpoints?: PageBreakpoints;
  /** What the page reads from the site's CMS (cmsBinding.ts). */
  cms?: PageCms;
  /** Present when the frame is a site component (pageComponents.ts). */
  component?: PageComponentInfo;
  concept: ReviewConcept;
  grid?: FrameGrid;
  height: number;
  /** What the page's layers do when used (pageInteractions.ts). */
  interactions?: PageInteractions;
  kitId: string | null;
  /** Where each linked element goes when the page is published, by id. */
  links?: Record<string, PageLink>;
  /** Present when the frame is a page of the board's website. */
  route?: PageRoute;
  sections?: PageContentSection[];
  version: 1;
  width: number;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const bounded = (value: unknown, min: number, max: number, fallback: number) =>
  typeof value === "number" && Number.isFinite(value)
    ? Math.round(Math.max(min, Math.min(max, value)))
    : fallback;

export const boxOf = (page: PageDesign, id: string, index = 0): PageBox =>
  page.boxes[id] ?? {
    height: 120,
    width: Math.min(360, page.width - 48),
    x: 24,
    y: Math.min(24 + index * 144, Math.max(0, page.height - 120)),
  };

export function pageElementBox(
  page: PageDesign,
  element: ReviewConceptElement,
  index: number
): PageBox {
  const box = boxOf(page, element.id, index);
  return element.fullHeight
    ? { ...box, height: Math.max(1, page.height - box.y) }
    : box;
}

export const cleanPageDesign = (value: unknown): PageDesign | null => {
  if (
    !value ||
    typeof value !== "object" ||
    !("version" in value) ||
    value.version !== 1
  ) {
    return null;
  }
  const raw = value as Partial<PageDesign>;
  const width = bounded(raw.width, 320, 4096, 1440);
  const height = bounded(raw.height, 200, 12_000, 900);
  const concept = cleanConcept(raw.concept);
  const ids = new Set(
    stepsOf(concept).flatMap((step) => step.elements.map((e) => e.id))
  );
  const boxes: Record<string, PageBox> = {};
  for (const id of ids) {
    const box = raw.boxes?.[id];
    if (!box || typeof box !== "object") {
      continue;
    }
    // A layer may hang off any edge of the page, or leave it, as in
    // Framer; the page clips it. A shorter viewport can leave authored
    // content below the fold.
    const x = bounded(box.x, -OFF_PAGE, OFF_PAGE, 0);
    const y = bounded(box.y, -OFF_PAGE, OFF_PAGE - 1, 0);
    const room = OFF_PAGE - Math.max(0, y);
    boxes[id] = {
      height: bounded(box.height, 1, room, Math.min(120, room)),
      width: bounded(box.width, 1, OFF_PAGE, Math.min(320, width)),
      x,
      y,
    };
  }
  const grid = cleanFrameGrid(raw.grid, ids);
  const route = cleanRoute(raw.route);
  // A layer inside a group can link and react too: a nav's links.
  const layerIds = new Set(
    stepsOf(concept).flatMap((step) =>
      everyElement(step.elements).map((e) => e.id)
    )
  );
  const links = cleanLinks(raw.links, layerIds);
  const interactions = cleanInteractions(raw.interactions, layerIds);
  const breakpoints = cleanBreakpoints(raw.breakpoints, ids, layerIds);
  const sections = cleanPageSections(raw.sections);
  // Components in sections can read the CMS too (cmsBinding.ts bindPage).
  const cms = cleanPageCms(
    raw.cms,
    new Set([
      ...stepsOf(concept).flatMap((step) =>
        everyElement(step.elements).map((e) => e.id)
      ),
      ...sectionElementIds(sections),
      // A section itself can show an item (cmsSections.ts), and so can
      // each of a Story's chapters.
      ...sections.map((section) => section.id),
      ...sections.flatMap((section) =>
        (section.story?.chapters ?? []).map((chapter) =>
          chapterCmsKey(section.id, chapter.id)
        )
      ),
    ])
  );
  const component = cleanComponentInfo(raw.component);
  return {
    ...(sections.length ? { sections } : {}),
    ...(cms ? { cms } : {}),
    ...(component ? { component } : {}),
    ...(grid ? { grid } : {}),
    ...(route ? { route } : {}),
    ...(Object.keys(links).length > 0 ? { links } : {}),
    ...(interactions ? { interactions } : {}),
    ...(Object.keys(breakpoints).length > 0 ? { breakpoints } : {}),
    boxes,
    concept,
    height,
    kitId:
      typeof raw.kitId === "string" && UUID.test(raw.kitId) ? raw.kitId : null,
    version: 1,
    width,
  };
};

/** Stored board config has already passed the server cleaner. Keep its identity
 * while drawing; parsing it on every pointer move would clone the whole page. */
export const pageDesignOf = (
  config: Record<string, unknown> | null
): PageDesign | null => {
  const page = config?.pageDesign as PageDesign | undefined;
  return page?.version === 1 &&
    page.concept &&
    Number.isFinite(page.width) &&
    Number.isFinite(page.height)
    ? page
    : null;
};

/**
 * The page as it is laid out at one breakpoint: the narrow width, its own
 * boxes where it has them and the desktop boxes scaled across where not, and
 * its hidden elements left out. Desktop is the page itself. A width with
 * its own layout grid uses it; otherwise desktop's grid lays it out too,
 * until a layer is placed by hand at that width (then boxes alone).
 */
export const pageAt = (
  page: PageDesign,
  breakpoint: Breakpoint
): PageDesign => {
  if (breakpoint === "desktop") {
    return page;
  }
  const width = BREAKPOINT_WIDTH[breakpoint];
  const override = page.breakpoints?.[breakpoint];
  const hidden = new Set(override?.hidden ?? []);
  const keep = (list: ReviewConceptElement[]) =>
    list.filter((element) => !hidden.has(element.id));
  const elements = withBreakpointStyles(
    keep(page.concept.elements),
    override?.styles
  );
  const boxes: Record<string, PageBox> = {};
  elements.forEach((element, index) => {
    const placed = override?.boxes[element.id];
    if (placed) {
      boxes[element.id] = placed;
      return;
    }
    const desktop = boxOf(page, element.id, index);
    const box = scaledBox(desktop, page.width, width);
    // Artwork inherits its placed aspect ratio when only the page gets narrower.
    if (element.kind === "canvas") {
      box.height = Math.max(
        1,
        Math.round((desktop.height * box.width) / desktop.width)
      );
    }
    boxes[element.id] = box;
  });
  const placedHere = Object.keys(override?.boxes ?? {}).length > 0;
  const { grid: desktopGrid, ...rest } = page;
  const grid =
    override?.grid ??
    (desktopGrid?.enabled && !placedHere ? desktopGrid : undefined);
  return {
    ...rest,
    ...(grid ? { grid } : {}),
    boxes,
    concept: {
      ...page.concept,
      elements,
      steps: page.concept.steps?.map((step) => ({
        ...step,
        elements: withBreakpointStyles(keep(step.elements), override?.styles),
      })),
    },
    height: override?.height ?? page.height,
    width,
  };
};
