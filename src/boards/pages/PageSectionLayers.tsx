import {
  Cloud,
  LayoutTemplate,
  PanelBottom,
  PanelTop,
  Sparkles,
  Star,
} from "lucide-react";
import type { PageContentSection } from "../../../config/pageSections.js";
import { SortableList } from "../../components/admin/SortableList";
import {
  PLACEMENT_NAME,
  sectionLabel,
  sectionNode,
  useSectionSelection,
} from "./sectionSelection";

const ICON = {
  footer: PanelBottom,
  hero: Star,
  section: LayoutTemplate,
  sky: Cloud,
  stage: PanelTop,
  story: Sparkles,
} as const;

/** The builder's canvas, where a section's box is drawn. */
const canvas = () => document.querySelector(".page-builder__screen");

/** Marks a section on the canvas while its row is pointed at. */
const hover = (section: PageContentSection | null) => {
  for (const node of document.querySelectorAll("[data-section-hover]")) {
    node.removeAttribute("data-section-hover");
  }
  if (section) {
    sectionNode(canvas(), section)?.setAttribute("data-section-hover", "");
  }
};

/**
 * The page's sections in Layers, in page order, as Framer's and Webflow's
 * layer trees list every section: a click selects one (its settings open in
 * the right panel) and scrolls the canvas to it; a drag reorders them.
 */
export function PageSectionLayers({
  onReorder,
  sections,
}: {
  onReorder: (sections: PageContentSection[]) => void;
  sections: PageContentSection[];
}) {
  const { pick, setPick } = useSectionSelection();
  if (sections.length === 0) {
    return null;
  }
  return (
    <section aria-label="Sections" className="page-builder__section-layers">
      <h3 className="page-builder__layers-heading">Sections</h3>
      <SortableList
        itemLabel={(s) => `${PLACEMENT_NAME[s.placement]} ${sectionLabel(s)}`}
        items={sections}
        onReorder={(ids) => {
          const byId = new Map(sections.map((s) => [s.id, s]));
          const next = ids.flatMap((id) => byId.get(id) ?? []);
          if (next.length === sections.length) {
            onReorder(next);
          }
        }}
      >
        {(section, { handle }) => {
          const Icon = ICON[section.placement];
          return (
            <div className="page-builder__layer-row">
              {sections.length > 1 ? handle : null}
              <button
                aria-pressed={pick?.id === section.id && !pick.elementId}
                className="page-builder__layer"
                onClick={() => {
                  setPick({ id: section.id, x: 0, y: 0 });
                  sectionNode(canvas(), section)?.scrollIntoView({
                    behavior: "smooth",
                    block: "start",
                  });
                }}
                onPointerEnter={() => hover(section)}
                onPointerLeave={() => hover(null)}
                title={PLACEMENT_NAME[section.placement]}
                type="button"
              >
                <Icon
                  aria-hidden
                  className="page-builder__layer-icon"
                  size={14}
                />
                <span className="page-builder__layer-kind">
                  {PLACEMENT_NAME[section.placement]}{" "}
                </span>
                <span className="page-builder__layer-name">
                  {sectionLabel(section)}
                </span>
              </button>
            </div>
          );
        }}
      </SortableList>
    </section>
  );
}
