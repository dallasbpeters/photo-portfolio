import { useState } from "react";
import { interactionsFor } from "../../../config/componentInteractions.js";
import { MAX_CONCEPT_ELEMENTS } from "../../../config/reviewConcept.js";
import { CmsPanel } from "./cms/CmsPanel";
import { useSiteCms } from "./cms/SiteCms";
import { PageInsertPanel } from "./PageInsertPanel";
import { PageLayerList } from "./PageLayerList";
import { PageSectionLayers } from "./PageSectionLayers";
import type { usePageCanvas } from "./usePageCanvas";

/** The root layers left out at the narrow width being edited, if any. */
const hiddenLayers = (editor: ReturnType<typeof usePageCanvas>) =>
  editor.atBreakpoint
    ? {
        ids: editor.page.breakpoints?.[editor.atBreakpoint.at]?.hidden ?? [],
        on: editor.atBreakpoint.at,
      }
    : undefined;

/** The Layers tab: the page's sections and layers, or a nudge toward Insert. */
function LayersTab({ editor }: { editor: ReturnType<typeof usePageCanvas> }) {
  const { elements, setSelected, setPlaying } = editor;
  const sections = editor.page.sections ?? [];
  return (
    <div className="page-builder__layers">
      <PageSectionLayers
        editor={editor}
        onReorder={(next) =>
          editor.write({ ...editor.resolved, sections: next })
        }
        sections={sections}
      />
      {elements.length && sections.length ? (
        <h3 className="page-builder__layers-heading">On the canvas</h3>
      ) : null}
      {elements.length ? (
        <PageLayerList
          elements={elements}
          hidden={hiddenLayers(editor)}
          initiallyHidden={new Set(interactionsFor(editor.resolved)?.hidden)}
          onChange={editor.reorderLayers}
          onSelect={(id) => {
            setSelected(id);
            setPlaying(false);
          }}
          onToggle={editor.toggleSelected}
          onUngroup={editor.ungroupLayer}
          selected={editor.selected}
          selection={editor.selection}
        />
      ) : null}
      {elements.length || sections.length ? null : (
        <p className="page-builder__hint">
          Nothing on this page yet. Add something from Insert.
        </p>
      )}
    </div>
  );
}

/** The left panel: Insert, Layers and the site's CMS. */
export function PageLeftPanel({
  editor,
  onInsert,
  onOpenCollection,
}: {
  editor: ReturnType<typeof usePageCanvas>;
  onInsert: (value: string) => void;
  onOpenCollection: (id: string) => void;
}) {
  const { canvasComponents, canvasError, doc, elements, page, playing } =
    editor;
  const cms = useSiteCms();
  const full = elements.length >= MAX_CONCEPT_ELEMENTS;
  // A page with something on it opens on its layers; an empty one on what
  // can go on it. A click on a tile shows the layer it made, as Framer's
  // insert menu closes; a drag leaves Insert open for the next one.
  const [tab, setTab] = useState<"insert" | "layers" | "cms">(
    elements.length ? "layers" : "insert"
  );
  return (
    <aside className="page-builder__library" data-surface="board">
      <div
        aria-label="Left panel"
        className="page-builder__tabs"
        role="tablist"
      >
        {(["insert", "layers", "cms"] as const).map((name) => (
          <button
            aria-controls={`page-builder-${name}`}
            aria-selected={tab === name}
            className="page-builder__tab"
            id={`page-builder-tab-${name}`}
            key={name}
            onClick={() => setTab(name)}
            role="tab"
            type="button"
          >
            {TAB_LABEL[name](
              elements.length + (editor.page.sections?.length ?? 0)
            )}
          </button>
        ))}
      </div>
      <div
        aria-labelledby={`page-builder-tab-${tab}`}
        className="page-builder__tab-panel"
        data-sortable-scroll=""
        id={`page-builder-${tab}`}
        role="tabpanel"
      >
        {tab === "cms" ? (
          <CmsPanel cms={cms} onOpen={onOpenCollection} />
        ) : null}
        {tab === "insert" ? (
          <PageInsertPanel
            canvasComponents={canvasComponents}
            canvasError={Boolean(canvasError)}
            disabled={full || playing}
            editor={editor}
            key={page.kitId}
            kitShaders={doc?.shaders ?? []}
            onInsert={(value) => {
              onInsert(value);
              setTab("layers");
            }}
            styles={doc?.componentStyles ?? []}
          />
        ) : null}
        {tab === "layers" ? <LayersTab editor={editor} /> : null}
      </div>
    </aside>
  );
}

const TAB_LABEL = {
  cms: () => "CMS",
  insert: () => "Insert",
  layers: (count: number) => `Layers (${count})`,
};
