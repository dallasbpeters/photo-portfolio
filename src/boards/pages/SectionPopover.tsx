import { ArrowUpLeft, GripVertical, X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  type ConceptSlot,
  everyElement,
} from "../../../config/conceptSlots.js";
import {
  type ConceptStyle,
  linkStyle,
  withOverrides,
} from "../../../config/conceptStyle.js";
import type { PageContentSection } from "../../../config/pageSections.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import {
  findSectionElement,
  findSectionParent,
  mapSectionElements,
  patchSectionElement,
} from "../../../config/sectionElements.js";
import { ReviewConceptElementFields } from "../../components/admin/ReviewConceptElementFields";
import {
  ContentOnly,
  ListedLayerStyle,
  LookEditedElsewhere,
  StackEditedElsewhere,
  WordsEditedElsewhere,
} from "../../components/admin/stackPanel";
import { useDraggablePanel } from "../hooks/useDraggablePanel";
import { useBuilderMode } from "./builderMode";
import { CmsSectionFields } from "./cms/CmsLayerFields";
import { templateId } from "./cms/cmsEdit";
import { KitComponentSave } from "./KitComponentSave";
import { LayerDragScope } from "./PageLayerDrag";
import { PageStylePanel } from "./PageStylePanel";
import { SectionFields } from "./SectionFields";
import { sectionLabel } from "./sectionSelection";
import type { usePageCanvas } from "./usePageCanvas";
import "./SectionPopover.css";

type Editor = ReturnType<typeof usePageCanvas>;

/** What a click on the canvas picked, and where, in the window. */
export interface SectionPick {
  /** A Story chapter clicked: the Story's panel opens on it. */
  chapterId?: string;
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
): {
  chapterId?: string;
  elementId?: string;
  section: PageContentSection;
} | null => {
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
  // A copy in a CMS list picks the component it was copied from.
  const drawnId = target
    .closest("[data-element-id]")
    ?.getAttribute("data-element-id");
  const elementId = drawnId ? templateId(drawnId) : undefined;
  if (elementId && findSectionElement([section], elementId)) {
    return { elementId, section };
  }
  // A Story chapter's own words or space: that chapter.
  const chapterId =
    target.closest("[data-chapter-id]")?.getAttribute("data-chapter-id") ??
    undefined;
  return chapterId ? { chapterId, section } : { section };
};

/**
 * What was clicked, in the draggable panel: an item's own properties (the
 * same fields as anywhere else), or the section's. Each edit is written
 * where the item sits, so the canvas shows it at once. It opens beside the
 * click, or where it was last dragged to; Esc or its close button shuts it.
 */
export function SectionPopover({
  docked = false,
  editor,
  onCanvas,
  onClose,
  pick,
}: {
  /** In the right panel, as Framer edits a selected section, not floating. */
  docked?: boolean;
  editor: Editor;
  /** Whether the page itself is on the canvas (not a component or the CMS). */
  onCanvas: boolean;
  onClose: () => void;
  pick: SectionPick | null;
}) {
  return pick && onCanvas && !editor.playing ? (
    // Slots edited here hold their own contents (stackPanel.ts).
    <StackEditedElsewhere.Provider value={false}>
      <PickPanel
        docked={docked}
        editor={editor}
        // A new click starts from what it hit.
        key={`${pick.id}:${pick.elementId}:${pick.chapterId}:${pick.x}:${pick.y}`}
        onClose={onClose}
        pick={pick}
      />
    </StackEditedElsewhere.Provider>
  ) : null;
}

/** A layer that follows no kit style, and is no card: its look is in Style. */
const ownLook = (element: ReviewConceptElement) =>
  !element.styleId && element.kind !== "card";

/**
 * An item's CMS binding first; then, in Design mode, Save to brand kit and
 * the Style panel a canvas layer has: its layout, spacing, size, position,
 * type, fill, border and shadow.
 */
function ItemHead({
  design,
  editor,
  element,
  layers,
  onLink,
  onPatch,
  slots,
}: {
  design: boolean;
  editor: Editor;
  element: ReviewConceptElement;
  /** The page's section layers, to find the grid this one sits in. */
  layers: readonly ReviewConceptElement[];
  /** The sections' own slots: a part straight in one sits in its grid. */
  slots: readonly ConceptSlot[];
  onLink: (style: ConceptStyle) => void;
  onPatch: (patch: Partial<ReviewConceptElement>) => void;
}) {
  return (
    <>
      {design ? null : (
        <CmsSectionFields editor={editor} elementId={element.id} />
      )}
      {design ? (
        <>
          <KitComponentSave
            component={element}
            onLinked={onLink}
            styles={editor.doc?.componentStyles}
          />
          <PageStylePanel
            brandDoc={editor.doc}
            element={element}
            layers={layers}
            look={ownLook(element)}
            onChange={onPatch}
            slots={slots}
          />
        </>
      ) : null}
    </>
  );
}

/** Every layer in the page's sections, top ones and what they hold. */
const sectionLayers = (sections: PageContentSection[]) => {
  const tops: ReviewConceptElement[] = [];
  for (const section of sections) {
    mapSectionElements(section, (el) => {
      tops.push(el);
      return el;
    });
  }
  return everyElement(tops);
};

function PickPanel({
  docked,
  editor,
  onClose,
  pick,
}: {
  docked: boolean;
  editor: Editor;
  onClose: () => void;
  pick: SectionPick;
}) {
  const panel = useRef<HTMLElement>(null);
  const drag = useDraggablePanel("page-builder:pick-panel");
  const [place, setPlace] = useState({ left: pick.x + EDGE, top: pick.y });
  const sections = editor.page.sections ?? [];
  const section = sections.find((s) => s.id === pick.id);
  // What the panel shows: the item clicked, or one that holds it (Select
  // parent), to reach a card's own variant from a word in it.
  const [chosen, setChosen] = useState(pick.elementId);
  const design = useBuilderMode() === "design";
  const element = chosen ? findSectionElement(sections, chosen) : null;
  const parent = chosen ? findSectionParent(sections, chosen) : null;
  // Beside the click, kept inside the window, unless it was dragged
  // somewhere: then it opens there (useDraggablePanel remembers).
  useLayoutEffect(() => {
    const el = panel.current;
    if (!el || docked) {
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
  }, [pick, docked]);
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
    chosen &&
    save(
      patchSectionElement(sections, chosen, (el) => ({
        ...el,
        ...withOverrides(el, next),
      }))
    );
  /** Another kit variant (or none): the item takes its look whole. */
  const link = (style: ConceptStyle | null) =>
    chosen &&
    save(
      patchSectionElement(sections, chosen, (el) => ({
        ...el,
        ...linkStyle(el, style),
        overrides: [],
        styleId: style?.id,
      }))
    );
  const layers = sectionLayers(sections);
  const slots = sections.flatMap((s) => [
    ...(s.slot ? [s.slot] : []),
    ...(s.story?.chapters ?? []).flatMap((c) => (c.slot ? [c.slot] : [])),
  ]);
  // A layer opened in a list (a card in a group, a group in the section)
  // has the Style panel a picked one has: every group is set the same way.
  const listedStyle = (listed: ReviewConceptElement) => (
    <PageStylePanel
      brandDoc={editor.doc}
      element={listed}
      layers={layers}
      look={ownLook(listed)}
      onChange={(next) =>
        save(
          patchSectionElement(sections, listed.id, (el) => ({
            ...el,
            ...withOverrides(el, next),
          }))
        )
      }
      slots={slots}
    />
  );
  const title = element
    ? element.layerName || element.text.split("\n")[0] || element.kind
    : sectionLabel(section);
  return (
    <aside
      aria-label={`${title} properties`}
      className={
        docked
          ? "section-dock"
          : [
              "panel-surface",
              "page-builder__inspector",
              "section-popover",
              drag.dragging ? "section-popover--dragging" : "",
            ]
              .filter(Boolean)
              .join(" ")
      }
      data-surface="board"
      onPointerDown={(event) => event.stopPropagation()}
      ref={panel}
      role={docked ? "region" : "dialog"}
      style={docked ? undefined : (drag.style ?? place)}
    >
      <header
        className="panel-header section-popover__head"
        {...(docked ? {} : drag.handleProps)}
      >
        <span className="panel-header__title">
          {docked ? null : <GripVertical aria-hidden size={13} />}
          <strong>{title}</strong>
        </span>
        {parent ? (
          <button
            className="panel-icon-button section-popover__parent"
            onClick={() => setChosen(parent.id)}
            title={`Select the ${parent.kind} that holds it`}
            type="button"
          >
            <ArrowUpLeft aria-hidden size={13} />
            Select parent
          </button>
        ) : null}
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
        <ItemHead
          design={design}
          editor={editor}
          element={element}
          layers={layers}
          onLink={link}
          onPatch={(next) => patch(next)}
          slots={slots}
        />
      ) : null}
      <WordsEditedElsewhere.Provider value={design}>
        <ListedLayerStyle.Provider value={design ? listedStyle : null}>
          {element ? (
            <LayerDragScope>
              <ContentOnly.Provider value={!design}>
                <LookEditedElsewhere.Provider
                  value={design && ownLook(element)}
                >
                  <ReviewConceptElementFields
                    brandDoc={editor.doc}
                    element={element}
                    initiallyOpen
                    key={element.id}
                    onChange={(next) => patch(next)}
                    onLink={link}
                    // As in the sidebar: a linked item shows what its kit style lets
                    // a copy change; one that follows none, everything.
                    showAllProps={element.kind === "group" || !element.styleId}
                    styles={editor.doc?.componentStyles.filter(
                      (style) => style.kind === element.kind
                    )}
                  />
                </LookEditedElsewhere.Provider>
              </ContentOnly.Provider>
            </LayerDragScope>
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
        </ListedLayerStyle.Provider>
      </WordsEditedElsewhere.Provider>
    </aside>
  );
}
