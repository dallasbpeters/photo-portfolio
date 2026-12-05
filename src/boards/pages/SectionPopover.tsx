import { GripVertical, X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { withOverrides } from "../../../config/conceptStyle.js";
import type { PageContentSection } from "../../../config/pageSections.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import {
  findSectionElement,
  patchSectionElement,
} from "../../../config/sectionElements.js";
import { ReviewConceptElementFields } from "../../components/admin/ReviewConceptElementFields";
import { StackEditedElsewhere } from "../../components/admin/stackPanel";
import { useDraggablePanel } from "../hooks/useDraggablePanel";
import { SectionFields } from "./SectionFields";
import type { usePageCanvas } from "./usePageCanvas";
import "./SectionPopover.css";

type Editor = ReturnType<typeof usePageCanvas>;

/** What a click on the canvas picked, and where, in the window. */
export interface SectionPick {
  /** An item inside the section (a card in its slot, a chapter's button). */
  elementId?: string;
  id: string;
  x: number;
  y: number;
}

/** The gap kept between the panel and the window's edges. */
const EDGE = 12;

/** The section a click landed in: the Stage header by its id, else its anchor. */
const sectionOf = (target: Element, sections: PageContentSection[]) => {
  const stage = target
    .closest("[data-site-stage]")
    ?.getAttribute("data-site-stage");
  if (stage) {
    return sections.find((s) => s.id === stage) ?? null;
  }
  const anchor = target.closest(".site-section[id]")?.id;
  return anchor ? (sections.find((s) => s.anchor === anchor) ?? null) : null;
};

/**
 * What a click on the canvas landed on: the item it hit inside a section
 * (marked with its id on the builder's canvas), or else the section. Null
 * off them, and on a placed layer, which the canvas selects itself.
 */
export const sectionAt = (
  target: EventTarget | null,
  sections: PageContentSection[]
): { elementId?: string; section: PageContentSection } | null => {
  if (
    !(target instanceof Element) ||
    target.closest(".page-design__component")
  ) {
    return null;
  }
  const section = sectionOf(target, sections);
  if (!section) {
    return null;
  }
  const elementId = target
    .closest("[data-element-id]")
    ?.getAttribute("data-element-id");
  return elementId && findSectionElement([section], elementId)
    ? { elementId, section }
    : { section };
};

/**
 * What was clicked, in the draggable panel: an item's own properties (the
 * same fields as anywhere else), or the section's. Each edit is written
 * where the item sits, so the canvas shows it at once. It opens beside the
 * click, or where it was last dragged to; Esc or its close button shuts it.
 */
export function SectionPopover({
  editor,
  onCanvas,
  onClose,
  pick,
}: {
  editor: Editor;
  /** Whether the page itself is on the canvas (not a component or the CMS). */
  onCanvas: boolean;
  onClose: () => void;
  pick: SectionPick | null;
}) {
  return pick && onCanvas && !editor.playing ? (
    // Slots edited here hold their own contents (stackPanel.ts).
    <StackEditedElsewhere.Provider value={false}>
      <PickPanel editor={editor} onClose={onClose} pick={pick} />
    </StackEditedElsewhere.Provider>
  ) : null;
}

function PickPanel({
  editor,
  onClose,
  pick,
}: {
  editor: Editor;
  onClose: () => void;
  pick: SectionPick;
}) {
  const panel = useRef<HTMLElement>(null);
  const drag = useDraggablePanel("page-builder:pick-panel");
  const [place, setPlace] = useState({ left: pick.x + EDGE, top: pick.y });
  const sections = editor.page.sections ?? [];
  const section = sections.find((s) => s.id === pick.id);
  const element = pick.elementId
    ? findSectionElement(sections, pick.elementId)
    : null;
  // Beside the click, kept inside the window, unless it was dragged
  // somewhere: then it opens there (useDraggablePanel remembers).
  useLayoutEffect(() => {
    const el = panel.current;
    if (!el) {
      return;
    }
    const { width, height } = el.getBoundingClientRect();
    const room = window.innerWidth - pick.x - EDGE * 2;
    const left = room >= width ? pick.x + EDGE : pick.x - width - EDGE;
    setPlace({
      left: Math.max(EDGE, Math.min(left, window.innerWidth - width - EDGE)),
      top: Math.max(
        EDGE,
        Math.min(pick.y - 24, window.innerHeight - height - EDGE)
      ),
    });
  }, [pick]);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);
  if (!section) {
    return null;
  }
  const save = (all: PageContentSection[]) =>
    editor.write({ ...editor.resolved, sections: all });
  const patch = (next: Partial<ReviewConceptElement>) =>
    pick.elementId &&
    save(
      patchSectionElement(sections, pick.elementId, (el) => ({
        ...el,
        ...withOverrides(el, next),
      }))
    );
  const title = element
    ? element.layerName || element.text.split("\n")[0] || element.kind
    : section.heading || section.anchor || "Section";
  return (
    <aside
      aria-label={`${title} properties`}
      className={[
        "panel-surface",
        "page-builder__inspector",
        "section-popover",
        drag.dragging ? "section-popover--dragging" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      data-surface="board"
      onPointerDown={(event) => event.stopPropagation()}
      ref={panel}
      role="dialog"
      style={drag.style ?? place}
    >
      <header
        className="panel-header section-popover__head"
        {...drag.handleProps}
      >
        <span className="panel-header__title">
          <GripVertical aria-hidden size={13} />
          <strong>{title}</strong>
        </span>
        <button
          aria-label="Close properties"
          className="panel-icon-button"
          onClick={onClose}
          type="button"
        >
          <X size={14} />
        </button>
      </header>
      {element ? (
        <ReviewConceptElementFields
          brandDoc={editor.doc}
          element={element}
          initiallyOpen
          key={element.id}
          onChange={(next) => patch(next)}
          styles={editor.doc?.componentStyles}
        />
      ) : (
        <SectionFields
          editor={editor}
          // Removing the section closes its panel.
          save={(all) => {
            save(all);
            if (!all.some((s) => s.id === section.id)) {
              onClose();
            }
          }}
          section={section}
          sections={sections}
        />
      )}
    </aside>
  );
}
