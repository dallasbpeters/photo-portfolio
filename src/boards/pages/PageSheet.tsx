import type { CSSProperties, ReactNode, Ref } from "react";
import { conceptFontStack } from "../../../config/conceptFont.js";
import { layerText } from "../../../config/conceptKinds.js";
import type { ConceptStep } from "../../../config/conceptSteps.js";
import {
  boxOf,
  type PageDesign,
  pageElementBox,
} from "../../../config/pageDesign.js";
import {
  gridCells,
  trackCss,
  tracksOf,
} from "../../../config/pageFrameGrid.js";
import type { PageInteractions } from "../../../config/pageInteractions.js";
import {
  PageLayersContext,
  type SheetLink,
} from "../../components/review/pageLayers";
import { StepElements } from "../../components/review/ReviewConceptPreview";
import { pageGrid } from "./pageGrid";
import "./PageDesignView.css";

export type { SheetLink } from "../../components/review/pageLayers";

/**
 * The layers inside groups that link or react: drawn in a box with their
 * id (ConceptItemFrame), so links and interactions reach them.
 */
const nestedLayers = (
  page: PageDesign,
  roots: ReadonlySet<string>,
  linked: boolean,
  interactions: PageInteractions | undefined
): Set<string> => {
  const rules = interactions?.rules ?? [];
  const ids = [
    ...rules.flatMap((rule) => [rule.source, rule.target]),
    ...(interactions?.hidden ?? []),
    ...(linked ? Object.keys(page.links ?? {}) : []),
  ];
  return new Set(ids.filter((id) => !roots.has(id)));
};

/**
 * One state of a page, drawn at its authored size and then scaled.
 *
 * Pure: no effects, no browser APIs, no editor state. The editor, the board,
 * the review and the published site all draw a page through this, so what is
 * designed is what is served. A published page passes `linkOf`, which turns a
 * linked element's box into an anchor; the editor passes none, so a click
 * there still selects.
 */
export function PageSheet({
  page,
  interactions = page.interactions,
  step,
  scale = 1,
  sheetRef,
  selectedChild,
  layerControl,
  linkOf,
  markIds = false,
  editing = false,
  children,
}: {
  children?: ReactNode;
  layerControl?: (id: string, label: string) => ReactNode;
  linkOf?: (id: string) => SheetLink | null;
  /** The builder: every element carries its id, for picking inside groups. */
  markIds?: boolean;
  editing?: boolean;
  page: PageDesign;
  interactions?: PageInteractions;
  scale?: number;
  selectedChild?: string | null;
  sheetRef?: Ref<HTMLDivElement>;
  step: ConceptStep | undefined;
}) {
  const grid = pageGrid(
    step?.elements.map((el, i) => pageElementBox(page, el, i)) ?? []
  );
  const layout = page.grid?.enabled ? page.grid : undefined;
  const cells = layout && gridCells(layout, step?.elements ?? []);
  const columns = layout && tracksOf(layout.columns);
  const { concept } = page;
  const roots = new Set(step?.elements.map((el) => el.id));
  const layers = {
    editing,
    hidden: new Set(interactions?.hidden),
    ids: nestedLayers(page, roots, Boolean(linkOf), interactions),
    linkOf,
  };
  return (
    <PageLayersContext.Provider value={layers}>
      <div
        className="page-design__sheet concept-canvas"
        data-page-height={page.height}
        data-page-width={page.width}
        ref={sheetRef}
        style={
          {
            // Editor chrome drawn inside the sheet (handles, outlines, the
            // size readout) divides by this to stay at screen size.
            "--sheet-scale": scale,
            background: concept.background,
            color: concept.color,
            fontFamily: conceptFontStack(
              concept.fontFamily,
              concept.fontRef,
              concept.fontId
            ),
            gap: layout?.gap,
            gridTemplateColumns: layout ? trackCss(layout.columns) : undefined,
            gridTemplateRows: layout ? trackCss(layout.rows) : grid.rows,
            // At least the page's height; taller when its rows grow (text
            // that wraps, a component taller than its box), never cut off.
            minHeight: page.height,
            transform: `scale(${scale})`,
            width: page.width,
          } as CSSProperties
        }
      >
        {step?.elements.map((element, i) => {
          const cell = cells?.get(element.id);
          const box = pageElementBox(page, element, i);
          const sidePanel =
            cell &&
            element.kind === "panel" &&
            cell.columnSpan === 1 &&
            columns?.[cell.column - 1] === "panel";
          const link = linkOf?.(element.id) ?? null;
          const content = (
            <StepElements
              elements={[
                element.kind === "canvas" ||
                element.kind === "shader" ||
                element.kind === "framer"
                  ? { ...element, canvasSize: boxOf(page, element.id, i) }
                  : element,
              ]}
              marks={{
                enter: step?.enter,
                markIds,
                selected: selectedChild,
                trigger: step?.trigger,
              }}
            />
          );
          return (
            <div
              className="page-design__component"
              data-editor-hidden={
                (editing && layers.hidden.has(element.id)) || undefined
              }
              data-group={element.kind === "group" || undefined}
              data-ix-hidden={
                (!editing && layers.hidden.has(element.id)) || undefined
              }
              data-page-layer={element.id}
              data-side-panel={sidePanel || undefined}
              inert={layers.hidden.has(element.id)}
              key={element.id}
              style={
                cell
                  ? ({
                      "--panel-open-width": `${box.width}px`,
                      gridColumn: `${cell.column} / span ${cell.columnSpan}`,
                      gridRow: `${cell.row} / span ${cell.rowSpan}`,
                      minWidth: 0,
                    } as CSSProperties)
                  : grid.style(box)
              }
            >
              {link ? (
                <a
                  className="page-design__link"
                  href={link.href}
                  {...(link.external
                    ? { rel: "noopener noreferrer", target: "_blank" }
                    : {})}
                >
                  {content}
                </a>
              ) : (
                content
              )}
              {!layers.hidden.has(element.id) &&
                layerControl?.(element.id, layerText(element) || element.kind)}
            </div>
          );
        })}
        {children}
      </div>
    </PageLayersContext.Provider>
  );
}
