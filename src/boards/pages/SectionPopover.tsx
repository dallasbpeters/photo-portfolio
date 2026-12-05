import { X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { PageContentSection } from "../../../config/pageSections.js";
import { StackEditedElsewhere } from "../../components/admin/stackPanel";
import { SectionFields } from "./SectionFields";
import type { usePageCanvas } from "./usePageCanvas";
import "./SectionPopover.css";

type Editor = ReturnType<typeof usePageCanvas>;

/** Where a section was clicked on the canvas, in the window. */
export interface SectionPick {
  id: string;
  x: number;
  y: number;
}

/** The gap kept between the panel and the window's edges. */
const EDGE = 12;

/**
 * The section a click on the canvas landed in: the Stage header by its id,
 * any other by its anchor (the id its element carries). Null off them, and
 * on a placed layer, which the canvas selects itself.
 */
export const sectionAt = (
  target: EventTarget | null,
  sections: PageContentSection[]
): PageContentSection | null => {
  if (
    !(target instanceof Element) ||
    target.closest(".page-design__component")
  ) {
    return null;
  }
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
 * A section's properties beside where it was clicked on the canvas: the
 * same fields as the sidebar (SectionFields), so it is edited where it is
 * seen. Esc, the close button, or a click off it closes it.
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
      <SectionPanel editor={editor} onClose={onClose} pick={pick} />
    </StackEditedElsewhere.Provider>
  ) : null;
}

function SectionPanel({
  editor,
  onClose,
  pick,
}: {
  editor: Editor;
  onClose: () => void;
  pick: SectionPick;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState({ left: pick.x + EDGE, top: pick.y });
  const sections = editor.page.sections ?? [];
  const section = sections.find((s) => s.id === pick.id);
  // Beside the click, kept inside the window: to the left of it when the
  // right side has no room, and moved up until its foot is on screen (it is
  // never taller than the window, so it always fits).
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
  return (
    <div
      aria-label={`${section.heading || section.anchor} properties`}
      className="page-builder__inspector section-popover"
      ref={panel}
      role="dialog"
      style={place}
    >
      <header className="section-popover__head">
        <strong>{section.heading || section.anchor || "Section"}</strong>
        <button
          aria-label="Close properties"
          className="section-popover__close"
          onClick={onClose}
          type="button"
        >
          <X size={14} />
        </button>
      </header>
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
    </div>
  );
}
