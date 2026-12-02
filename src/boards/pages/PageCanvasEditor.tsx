import { paletteProperties } from "../../../config/paletteBinding.js";
import "@fontsource-variable/public-sans/wght.css";
import "@fontsource/archivo/latin-600.css";
import { ArrowLeft, Play, Plus, Trash2 } from "lucide-react";
import { type CSSProperties, type KeyboardEvent, useState } from "react";
import { MAX_CONCEPT_STEPS } from "../../../config/conceptSteps.js";
import {
  framerModuleUrl,
  framerName,
} from "../../../config/framerComponent.js";
import type { PageDesign } from "../../../config/pageDesign.js";
import { MAX_CONCEPT_ELEMENTS } from "../../../config/reviewConcept.js";
import { KitStyleSyncProvider } from "../../components/admin/kitStyleSync";
import { CanvasComponentKit } from "../../components/admin/ReviewCanvasComponents";
import type { BoardItem } from "../../types";
import { PanelEdge } from "../creative/PanelEdge";
import { usePanelWidths } from "../creative/usePanelWidths";
import {
  ALL_SHADERS,
  newLayerId,
  newShaderConfig,
} from "../shaders/shaderConfig";
import { CmsCollectionView } from "./cms/CmsCollectionView";
import { CmsPanel } from "./cms/CmsPanel";
import { CmsPreviewPage } from "./cms/cmsPreview";
import { useSiteCms } from "./cms/SiteCms";
import { PageBreakpointBar } from "./PageBreakpointBar";
import { PageBrowserPreview } from "./PageBrowserPreview";
import { PageCanvasInspector } from "./PageCanvasInspector";
import { PageCanvasMenu } from "./PageCanvasMenu";
import { PageCanvasStage } from "./PageCanvasStage";
import { PageComponentEditor } from "./PageComponentEditor";
import { PageDesignView } from "./PageDesignView";
import { FRAMER_INSERT } from "./PageFramerFields";
import { KIT_SHADER, PageInsertPanel, STOCK_SHADER } from "./PageInsertPanel";
import { LayerDragProvider } from "./PageLayerDrag";
import { PageLayerList } from "./PageLayerList";
import { type LibraryPlacement, libraryDrop } from "./pageLibraryDrag";
import { SITE_COMPONENT, useSiteComponentActions } from "./siteComponents";
import { usePageCanvas } from "./usePageCanvas";
import { usePageEditorDialog } from "./usePageEditorDialog";
import "./PageCanvasEditor.css";

/** ⌘ shortcuts that act on the selected layers. */
const selectionShortcuts: Record<
  string,
  (editor: ReturnType<typeof usePageCanvas>) => void
> = {
  c: (editor) => editor.copySelected(),
  d: (editor) => editor.duplicateSelected(),
  x: (editor) => {
    editor.copySelected();
    editor.removeSelected();
  },
};

/** ⌘A selects every layer, Delete removes the selection, ⌘D duplicates it
 * and ⌘C, ⌘X and ⌘V copy, cut and paste, unless a field has the keys. */
const canvasShortcut = (
  event: KeyboardEvent<HTMLDivElement>,
  editor: ReturnType<typeof usePageCanvas>
) => {
  if (
    event.target instanceof HTMLElement &&
    event.target.closest("input, textarea, select, [contenteditable=true]")
  ) {
    return;
  }
  const command = event.metaKey || event.ctrlKey;
  const key = event.key.toLowerCase();
  if (command && key === "a") {
    event.preventDefault();
    editor.selectMany(editor.elements.map((el) => el.id));
    return;
  }
  if (command && key === "v") {
    event.preventDefault();
    editor.paste();
    return;
  }
  if (!editor.selected) {
    return;
  }
  if (!command && (key === "delete" || key === "backspace")) {
    event.preventDefault();
    editor.removeSelected();
    return;
  }
  const action = command ? selectionShortcuts[key] : undefined;
  if (action) {
    event.preventDefault();
    action(editor);
  }
};

/** The root layers left out at the narrow width being edited, if any. */
const hiddenLayers = (editor: ReturnType<typeof usePageCanvas>) =>
  editor.atBreakpoint
    ? {
        ids: editor.page.breakpoints?.[editor.atBreakpoint.at]?.hidden ?? [],
        on: editor.atBreakpoint.at,
      }
    : undefined;

/** The Layers tab: the page's layers, or a nudge toward Insert. */
function LayersTab({ editor }: { editor: ReturnType<typeof usePageCanvas> }) {
  const { elements, setSelected, setPlaying } = editor;
  return (
    <div className="page-builder__layers">
      {elements.length ? (
        <PageLayerList
          elements={elements}
          hidden={hiddenLayers(editor)}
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
      ) : (
        <p className="page-builder__hint">
          Nothing on this page yet. Add something from Insert.
        </p>
      )}
    </div>
  );
}

/** The left panel: Insert, Layers and the site's CMS. */
function PageLeftPanel({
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
    <aside className="page-builder__library">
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
            {TAB_LABEL[name](elements.length)}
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

/** What fills the middle: a CMS collection, a component, or the page. */
const mainView = (
  cmsOpen: string | null,
  component: unknown,
  playing: boolean
): "cms" | "component" | "page" => {
  if (cmsOpen) {
    return "cms";
  }
  return component && !playing ? "component" : "page";
};

/** Adds a tile's layer: a kit or stock shader, or a plain kind. */
const insertValue = (
  { add, doc }: ReturnType<typeof usePageCanvas>,
  value: string,
  placement?: LibraryPlacement
) => {
  if (value.startsWith(KIT_SHADER)) {
    const saved = doc?.shaders.find(
      (shader) => shader.id === value.slice(KIT_SHADER.length)
    );
    if (saved) {
      add("shader", saved, placement);
    }
    return;
  }
  if (value.startsWith(STOCK_SHADER)) {
    const name = value.slice(STOCK_SHADER.length);
    if (ALL_SHADERS.some((shader) => shader.name === name)) {
      add(
        "shader",
        { id: newLayerId(), name, ...newShaderConfig(name) },
        placement
      );
    }
    return;
  }
  if (value.startsWith(FRAMER_INSERT)) {
    const url = framerModuleUrl(value.slice(FRAMER_INSERT.length));
    if (url) {
      const name = framerName(url);
      add("framer", undefined, placement, {
        canvasSize: { height: 240, width: 360 },
        framer: { name, props: {}, url },
        text: name,
      });
    }
    return;
  }
  add(value, undefined, placement);
};

const TAB_LABEL = {
  cms: () => "CMS",
  insert: () => "Insert",
  layers: (count: number) => `Layers (${count})`,
};

export function PageCanvasEditor({
  frame,
  onChange,
  onClose,
}: {
  frame: BoardItem;
  onChange: (page: PageDesign) => void;
  onClose: () => void;
}) {
  const editor = usePageCanvas(frame, onChange);
  const widths = usePanelWidths("page-builder:panels", 0.32);
  const dialog = usePageEditorDialog(onClose);
  const {
    page,
    doc,
    selected,
    setSelected,
    playing,
    setPlaying,
    steps,
    at,
    setIndex,
    addStep,
    removeState,
  } = editor;
  const cms = useSiteCms();
  // A collection opened from the CMS tab, shown over the canvas.
  const [collectionId, setCollectionId] = useState<string | null>(null);
  const cmsOpen = cms && !playing ? collectionId : null;
  // The component whose variants fill the canvas, Framer's component view.
  const [componentId, setComponentId] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const component = editor.all.find(
    (el) => el.id === componentId && el.group?.stateful
  );
  const view = mainView(cmsOpen, component, playing);
  const openComponent = (id: string) => {
    if (editor.all.some((el) => el.id === id && el.group?.stateful)) {
      setComponentId(id);
      setPlaying(false);
    }
  };
  const siteComponents = useSiteComponentActions(editor);
  /** One way in for a click on a tile and a drop on the page. */
  const insert = (value: string, placement?: LibraryPlacement) =>
    value.startsWith(SITE_COMPONENT)
      ? siteComponents?.place(value.slice(SITE_COMPONENT.length), placement)
      : insertValue(editor, value, placement);
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (component && event.key === "Escape") {
      event.preventDefault();
      setComponentId(null);
      return;
    }
    if (!(playing || component)) {
      canvasShortcut(event, editor);
    }
    dialog.onKeyDown(event);
  };
  const builder = (
    // biome-ignore lint/a11y/noNoninteractiveElementInteractions: the dialog scopes editor shortcuts away from the board
    <div
      aria-label={`Build page ${frame.body || "Page"}`}
      aria-modal="true"
      className="page-builder"
      data-frame-editor=""
      data-surface="board"
      onKeyDown={onKeyDown}
      ref={dialog.ref}
      role="dialog"
      style={
        {
          ...paletteProperties(doc?.palette),
          "--inspector-width": `${widths.panels.right}px`,
          "--library-width": `${widths.panels.left}px`,
        } as CSSProperties
      }
    >
      <header className="page-builder__header">
        <button
          className="page-builder__button"
          onClick={onClose}
          type="button"
        >
          <ArrowLeft size={15} /> Done
        </button>
        <strong>{frame.body || "Page"}</strong>
        <PageBreakpointBar editor={editor} />
        <nav aria-label="Page states" className="page-builder__steps">
          {steps.map((s, i) => (
            <button
              aria-pressed={at === i}
              className="page-builder__button"
              key={s.id}
              onClick={() => {
                setIndex(i);
                setSelected(null);
                setPlaying(false);
              }}
              type="button"
            >
              State {i + 1}
            </button>
          ))}
          <button
            aria-label="Add state"
            className="page-builder__button"
            disabled={steps.length >= MAX_CONCEPT_STEPS}
            onClick={addStep}
            title="Add state"
            type="button"
          >
            <Plus size={14} />
          </button>
          {at > 0 ? (
            <button
              aria-label="Remove state"
              className="page-builder__button"
              onClick={removeState}
              title="Remove state"
              type="button"
            >
              <Trash2 size={14} />
            </button>
          ) : null}
        </nav>
        <button
          aria-pressed={playing}
          className="page-builder__button"
          onClick={() => setPlaying(!playing)}
          type="button"
        >
          <Play size={15} />
          {playing ? "Edit page" : "Preview"}
        </button>
        <PageBrowserPreview
          content={cms?.content ?? null}
          page={page}
          paletteStyle={paletteProperties(doc?.palette) as CSSProperties}
          title={frame.body || "Page"}
        />
      </header>
      <PageLeftPanel
        editor={editor}
        onInsert={insert}
        onOpenCollection={setCollectionId}
      />
      <PanelEdge label="component library" panels={widths} side="left" />
      <main className="page-builder__main">
        {cms && cmsOpen && view === "cms" ? (
          <CmsCollectionView
            cms={cms}
            collectionId={cmsOpen}
            onClose={() => setCollectionId(null)}
          />
        ) : null}
        {component && view === "component" ? (
          <PageComponentEditor
            component={component}
            editor={editor}
            onClose={() => {
              setComponentId(null);
              setSelected(component.id);
            }}
          />
        ) : null}
        {view === "page" ? (
          <div
            className="page-builder__workspace"
            onPointerDown={(event) => {
              if (
                !playing &&
                event.button === 0 &&
                event.target instanceof Element &&
                !event.target.closest(".page-design__component, button")
              ) {
                setSelected(null);
              }
            }}
          >
            <div
              {...(playing
                ? {}
                : libraryDrop(Boolean(editor.layout.grid?.enabled), insert))}
              className="page-builder__screen"
              style={{ maxWidth: editor.layout.width }}
            >
              {playing ? (
                <CmsPreviewPage page={editor.layout}>
                  {(bound) => <PageDesignView page={bound} />}
                </CmsPreviewPage>
              ) : (
                <PageCanvasStage
                  onBoxes={editor.setBoxes}
                  onMenu={(id, point) => {
                    if (!editor.selection.includes(id)) {
                      setSelected(id);
                    }
                    setMenu(point);
                  }}
                  onOpen={openComponent}
                  onSelect={setSelected}
                  onSelectMany={editor.selectMany}
                  onToggle={editor.toggleSelected}
                  page={editor.layout}
                  selected={selected}
                  selection={editor.selection}
                  stepIndex={at}
                />
              )}
            </div>
          </div>
        ) : null}
      </main>
      <PanelEdge label="inspector" panels={widths} side="right" />
      <CanvasComponentKit.Provider value={page.kitId}>
        <KitStyleSyncProvider kitId={page.kitId}>
          <PageCanvasInspector
            editor={editor}
            onEditComponent={component ? undefined : openComponent}
          />
        </KitStyleSyncProvider>
      </CanvasComponentKit.Provider>
    </div>
  );
  return (
    <LayerDragProvider move={editor.moveLayer}>
      {builder}
      {menu && editor.selected ? (
        <PageCanvasMenu
          at={menu}
          editor={editor}
          onClose={() => setMenu(null)}
          onEditComponent={openComponent}
        />
      ) : null}
    </LayerDragProvider>
  );
}
