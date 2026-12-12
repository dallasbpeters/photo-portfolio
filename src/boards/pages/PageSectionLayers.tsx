import {
  Cloud,
  Database,
  LayoutTemplate,
  PanelBottom,
  PanelTop,
  Sparkles,
  Star,
} from "lucide-react";
import type { PageContentSection } from "../../../config/pageSections.js";
import { SortableList } from "../../components/admin/SortableList";
import { sectionCmsSummary } from "./cms/SectionCmsDialog";
import { useOpenSectionContent } from "./cms/SectionContentHost";
import { useSiteCms } from "./cms/SiteCms";
import type { usePageCanvas } from "./usePageCanvas";
import "./PageSectionLayers.css";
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

/** A section's CMS button: what it shows, or a way to connect it. */
function CmsButton({
  onClick,
  section,
  summary,
}: {
  onClick: () => void;
  section: PageContentSection;
  summary: string | null;
}) {
  return (
    <button
      aria-label={
        summary
          ? `${sectionLabel(section)}: from ${summary}`
          : `Connect ${sectionLabel(section)} to CMS`
      }
      className="page-builder__layer-cms"
      data-connected={summary ? "" : undefined}
      onClick={onClick}
      title={summary ? `From ${summary}` : "Connect to CMS"}
      type="button"
    >
      <Database aria-hidden size={12} />
      {summary ? <span>{summary}</span> : null}
    </button>
  );
}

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
 * Each row connects its section to the CMS (the database button), and says
 * what it shows once it does: "Pretext Sections · Features".
 */
export function PageSectionLayers({
  editor,
  onReorder,
  sections,
}: {
  /** The builder: its CMS connections. Without it, no CMS button. */
  editor?: ReturnType<typeof usePageCanvas>;
  onReorder: (sections: PageContentSection[]) => void;
  sections: PageContentSection[];
}) {
  const { pick, setPick } = useSectionSelection();
  const site = useSiteCms();
  const openContent = useOpenSectionContent();
  const collections = site?.content?.collections ?? [];
  const canConnect = (section: PageContentSection) =>
    Boolean(editor && site && openContent) &&
    !["stage", "sky", "story"].includes(section.placement);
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
              {canConnect(section) && editor ? (
                <CmsButton
                  onClick={() => openContent?.(section.id)}
                  section={section}
                  summary={sectionCmsSummary(editor.page, section, collections)}
                />
              ) : null}
            </div>
          );
        }}
      </SortableList>
    </section>
  );
}
