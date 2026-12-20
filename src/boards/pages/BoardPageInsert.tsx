import { GripVertical, X } from "lucide-react";
import { toast } from "sonner";
import type { PageDesign } from "../../../config/pageDesign.js";
import { MAX_CONCEPT_ELEMENTS } from "../../../config/reviewConcept.js";
import { KitStyleSyncProvider } from "../../components/admin/kitStyleSync";
import { CanvasComponentKit } from "../../components/admin/ReviewCanvasComponents";
import type { BoardItem } from "../../types";
import { useDraggablePanel } from "../hooks/useDraggablePanel";
import { PageInsertPanel } from "./PageInsertPanel";
import { insertValue } from "./pageInsertValue";
import { SITE_COMPONENT, useSiteComponentActions } from "./siteComponents";
import { usePageCanvas } from "./usePageCanvas";
import "../panels/BrandDock.css";
import "./PageCanvasEditor.css";
import "./PageSidebar.css";
import "./BoardPageInsert.css";

/**
 * Sections and components, added to a page frame from the board: the page
 * builder's Insert tab, without opening the page builder. A tile goes at
 * the end of the page selected on the board.
 */

function Tiles({
  frame,
  onChange,
}: {
  frame: BoardItem;
  onChange: (page: PageDesign) => void;
}) {
  const editor = usePageCanvas(frame, onChange);
  const site = useSiteComponentActions(editor);
  const { canvasComponents, canvasError, doc, elements, page } = editor;
  const insert = (value: string) => {
    if (value.startsWith(SITE_COMPONENT)) {
      site?.place(value.slice(SITE_COMPONENT.length));
    } else {
      insertValue(editor, value);
    }
    toast.success(`Added to ${frame.body || "the page"}`);
  };
  return (
    <CanvasComponentKit.Provider value={page.kitId}>
      <KitStyleSyncProvider kitId={page.kitId}>
        <PageInsertPanel
          canvasComponents={canvasComponents}
          canvasError={Boolean(canvasError)}
          disabled={elements.length >= MAX_CONCEPT_ELEMENTS}
          editor={editor}
          key={page.kitId}
          kitShaders={doc?.shaders ?? []}
          onInsert={insert}
          styles={doc?.componentStyles ?? []}
        />
      </KitStyleSyncProvider>
    </CanvasComponentKit.Provider>
  );
}

export function BoardPageInsert({
  frame,
  onChange,
  onClose,
}: {
  /** The page frame selected on the board, if one is. */
  frame: BoardItem | null;
  onChange: (frameId: string, page: PageDesign) => void;
  onClose: () => void;
}) {
  const drag = useDraggablePanel("board-page-insert:position");
  return (
    <aside
      aria-label="Sections and components"
      className={
        drag.dragging
          ? "brand-dock board-page-insert brand-dock--dragging"
          : "brand-dock board-page-insert"
      }
      style={drag.style}
    >
      <header className="brand-dock__head" {...drag.handleProps}>
        <GripVertical aria-hidden className="brand-dock__grip" size={14} />
        <span className="board-page-insert__title">
          {frame ? `Add to ${frame.body || "page"}` : "Sections and components"}
        </span>
        <button
          aria-label="Close sections and components"
          className="brand-dock__close"
          onClick={onClose}
          type="button"
        >
          <X size={14} />
        </button>
      </header>
      <div className="board-page-insert__body">
        {frame ? (
          <Tiles
            frame={frame}
            key={frame.id}
            onChange={(page) => onChange(frame.id, page)}
          />
        ) : (
          <p className="page-builder__hint">
            Select a page frame on the board. Then click a section or a
            component to add it to that page.
          </p>
        )}
      </div>
    </aside>
  );
}
