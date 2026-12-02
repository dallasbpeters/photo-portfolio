import type { CSSProperties, ReactNode, Ref } from "react";
import { conceptFontStack } from "../../../config/conceptFont.js";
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
import { StepElements } from "../../components/review/ReviewConceptPreview";
import { pageGrid } from "./pageGrid";
import "./PageDesignView.css";

/** Where a linked element goes, as the published page writes it. */
export interface SheetLink {
  external: boolean;
  href: string;
}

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
  step,
  scale = 1,
  sheetRef,
  selectedChild,
  layerControl,
  linkOf,
  children,
}: {
  children?: ReactNode;
  layerControl?: (id: string, label: string) => ReactNode;
  linkOf?: (id: string) => SheetLink | null;
  page: PageDesign;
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
  return (
    <div
      className="page-design__sheet concept-canvas"
      data-page-height={page.height}
      data-page-width={page.width}
      ref={sheetRef}
      style={{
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
        height: page.height,
        transform: `scale(${scale})`,
        width: page.width,
      }}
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
              selected: selectedChild,
              trigger: step?.trigger,
            }}
          />
        );
        return (
          <div
            className="page-design__component"
            data-group={element.kind === "group" || undefined}
            data-page-layer={element.id}
            data-side-panel={sidePanel || undefined}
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
            {layerControl?.(element.id, element.text || element.kind)}
          </div>
        );
      })}
      {children}
    </div>
  );
}
