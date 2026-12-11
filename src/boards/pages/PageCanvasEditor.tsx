import { initialState } from "../../../config/componentStates.js";
import { everyElement } from "../../../config/conceptSlots.js";
import { paletteProperties } from "../../../config/paletteBinding.js";
import { useSanityPageSync } from "./cms/useSanityPageSync";
import { insertSection } from "./sectionInsert";
import "@fontsource-variable/public-sans/wght.css";
import "@fontsource/archivo/latin-600.css";
import {
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  useEffect,
  useMemo,
  useState,
} from "react";
import { toast } from "sonner";
import {
  framerModuleUrl,
  framerName,
} from "../../../config/framerComponent.js";
import type { PageDesign } from "../../../config/pageDesign.js";
import type { PageContentSection } from "../../../config/pageSections.js";
import { KitStyleSyncProvider } from "../../components/admin/kitStyleSync";
import { CanvasComponentKit } from "../../components/admin/ReviewCanvasComponents";
import { ElementPickContext } from "../../components/review/pageLayers";
import type { BoardItem } from "../../types";
import { openComponentEditor } from "../components/componentEditorEvents";
import { rememberComponents } from "../components/store";
import { PanelEdge } from "../creative/PanelEdge";
import { usePanelWidths } from "../creative/usePanelWidths";
import {
  ALL_SHADERS,
  newLayerId,
  newShaderConfig,
} from "../shaders/shaderConfig";
import { CanvasLayerPick } from "./CanvasVariantLayerFields";
import { CmsCollectionView } from "./cms/CmsCollectionView";
import { CmsPreviewPage } from "./cms/cmsPreview";
import { useSiteCms } from "./cms/SiteCms";
import { PagePlayback } from "./FramerPagePreview";
import { PageBuilderHeader } from "./PageBuilderHeader";
import { PageCanvasInspector } from "./PageCanvasInspector";
import { PageCanvasMenu } from "./PageCanvasMenu";
import { PageCanvasStage } from "./PageCanvasStage";
import { PageComponentEditor } from "./PageComponentEditor";
import { FRAMER_INSERT } from "./PageFramerFields";
import { KIT_SHADER, STOCK_SHADER } from "./PageInsertPanel";
import { LayerDragProvider } from "./PageLayerDrag";
import { PageLeftPanel } from "./PageLeftPanel";
import { useTextTyping } from "./PageTextEdit";
import { selectedComponent } from "./PageVariantFields";
import { useCanvasNav } from "./pageCanvasNav";
import { type LibraryPlacement, libraryDrop } from "./pageLibraryDrag";
import { canvasShortcut, escapeSelection } from "./pageShortcuts";
import { usePageZoom } from "./pageZoom";
import { SectionAddButton } from "./SectionAddButton";
import { type SectionPick, sectionAt } from "./SectionPopover";
import {
  SectionSelectionContext,
  sectionAtPoint,
  useSectionCanvasMarks,
} from "./sectionSelection";
import { sectionShortcut } from "./sectionShortcuts";
import { SITE_COMPONENT, useSiteComponentActions } from "./siteComponents";
import { usePageCanvas } from "./usePageCanvas";
import { usePageEditorDialog } from "./usePageEditorDialog";
import "./PageCanvasEditor.css";
// Last: the sidebars' look sits over the rules above.
import "./PageSidebar.css";

/** The right panel: its edge to drag, and the selection's properties. */
function PageRightPanel({
  editor,
  onEditComponent,
  view,
  widths,
}: {
  editor: ReturnType<typeof usePageCanvas>;
  onEditComponent: (id: string, variantId?: string) => void;
  view: ReturnType<typeof mainView>;
  widths: ReturnType<typeof usePanelWidths>;
}) {
  if (view === "cms") {
    return null;
  }
  return (
    <>
      <PanelEdge label="inspector" panels={widths} side="right" />
      <CanvasComponentKit.Provider value={editor.page.kitId}>
        <KitStyleSyncProvider kitId={editor.page.kitId}>
          <PageCanvasInspector
            editor={editor}
            // A component's variants are open: no way into another.
            onEditComponent={view === "component" ? undefined : onEditComponent}
            sectionsOnCanvas={view === "page"}
          />
        </KitStyleSyncProvider>
      </CanvasComponentKit.Provider>
    </>
  );
}

/** The page builder's narrowest panels: Insert's tiles, and a row of fields. */
const PANEL_LEAST = { left: 248, right: 320 };

function rememberedVariant(frameId: string, componentId: string) {
  try {
    return sessionStorage.getItem(
      `page-component-variant:${frameId}:${componentId}`
    );
  } catch {
    return null;
  }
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
  editor: ReturnType<typeof usePageCanvas>,
  value: string,
  placement?: LibraryPlacement,
  onSection?: (id: string) => void
) => {
  if (insertSection(editor, value, onSection)) {
    return;
  }
  const { add, doc } = editor;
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

/**
 * A press on the canvas, off any layer: lets go of the selection, and opens
 * the section pressed in (if any) in its floating panel, or closes it.
 */
const pickOnCanvas = (
  event: PointerEvent<HTMLDivElement>,
  playing: boolean,
  sections: PageContentSection[] | undefined,
  to: {
    deselect: () => void;
    pickSection: (pick: SectionPick | null) => void;
  }
) => {
  const { target } = event;
  // The builder's own controls are left alone; a button drawn on the page
  // (an item in a section, marked with its id) is picked like any item.
  const control =
    target instanceof Element &&
    target.closest("button") &&
    !target.closest("[data-element-id]");
  if (
    playing ||
    event.button !== 0 ||
    !(target instanceof Element) ||
    target.closest(".page-design__component") ||
    control
  ) {
    return;
  }
  to.deselect();
  // A Sky takes no clicks (it is drawn behind the page): find it by place.
  const under = sectionAtPoint(
    event.currentTarget,
    sections ?? [],
    event.clientX,
    event.clientY
  );
  const hit =
    sectionAt(target, sections ?? []) ?? (under ? { section: under } : null);
  to.pickSection(
    hit
      ? {
          ...(hit.elementId ? { elementId: hit.elementId } : {}),
          ...("chapterId" in hit && hit.chapterId
            ? { chapterId: hit.chapterId }
            : {}),
          id: hit.section.id,
          x: event.clientX,
          y: event.clientY,
        }
      : null
  );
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
  const widths = usePanelWidths("page-builder:panels", 0.32, PANEL_LEAST);
  const dialog = usePageEditorDialog(onClose);
  const zoom = usePageZoom(editor.layout.width);
  const canvasRef = useCanvasNav({
    pageWidth: editor.layout.width,
    setZoom: zoom.setZoom,
  });
  const { doc, selected, setSelected, playing, setPlaying, at } = editor;
  const paletteStyle = useMemo(
    () => paletteProperties(doc?.palette) as CSSProperties,
    [doc?.palette]
  );
  const cms = useSiteCms();
  const sanity = useSanityPageSync(frame.id, editor.page, editor.write);
  // A collection opened from the CMS tab, shown over the canvas.
  const [collectionId, setCollectionId] = useState<string | null>(null);
  const cmsOpen = cms && !playing ? collectionId : null;
  // The component whose variants fill the canvas, Framer's component view.
  const [componentId, setComponentId] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const [sectionPick, setSectionPick] = useState<SectionPick | null>(null);
  const sectionSelection = useMemo(
    () => ({ pick: sectionPick, setPick: setSectionPick }),
    [sectionPick]
  );
  const canvasMarks = useSectionCanvasMarks(editor.page.sections, sectionPick);
  const component = editor.all.find(
    (el) => el.id === componentId && el.group?.stateful
  );
  const view = mainView(cmsOpen, component, playing);
  const [picked, setPicked] = useState<{ variant: string; lid: string } | null>(
    null
  );
  useEffect(() => {
    if (!(component?.group && selected)) {
      return;
    }
    const variant = component.group.elements.find((v) =>
      everyElement([v]).some((el) => el.id === selected)
    );
    if (variant) {
      try {
        sessionStorage.setItem(
          `page-component-variant:${frame.id}:${component.id}`,
          variant.id
        );
      } catch {
        /* Selection is still held in this editor. */
      }
    }
  }, [component, frame.id, selected]);
  const typing = useTextTyping(editor.all, selected, editor.patchElement);
  const siteComponents = useSiteComponentActions(editor);
  const openComponent = (id: string, variantId?: string) => {
    if (variantId) {
      setComponentId(id);
      setSelected(variantId);
      setPlaying(false);
      return;
    }
    const layer = editor.all.find((el) => el.id === id);
    const owner = selectedComponent(editor, id);
    if (
      owner?.component.group &&
      (layer?.canvasComponent || layer?.group?.stateful)
    ) {
      const { group } = owner.component;
      setComponentId(owner.component.id);
      const active = group.elements[initialState(group)]?.id;
      const remembered = rememberedVariant(frame.id, owner.component.id);
      const previous = group.elements.find(
        (v) =>
          v.id === remembered ||
          everyElement([v]).some((el) => el.id === selected)
      );
      setSelected(owner.index === null ? (previous?.id ?? active ?? id) : id);
      setPlaying(false);
      return;
    }
    // A site component's instance opens its main component, as in Framer.
    const instance = siteComponents?.around(id);
    if (instance) {
      siteComponents?.open(instance.component.id);
      return;
    }
    if (layer?.canvasComponent) {
      const master = editor.canvasComponents.find(
        (c) => c.id === layer.canvasComponent?.id
      );
      if (!master) {
        toast.error("The main component is unavailable in this kit.");
        return;
      }
      rememberComponents([master]);
      openComponentEditor({ componentId: master.id });
    } else if (layer && typing.open(layer)) {
      setSelected(id);
    }
  };
  /** One way in for a click on a tile and a drop on the page. */
  const insert = (value: string, placement?: LibraryPlacement) =>
    value.startsWith(SITE_COMPONENT)
      ? siteComponents?.place(value.slice(SITE_COMPONENT.length), placement)
      : insertValue(editor, value, placement, (id) =>
          setSectionPick({ id, x: 0, y: 0 })
        );
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (component && event.key === "Escape") {
      event.preventDefault();
      setComponentId(null);
      return;
    }
    if (
      !(playing || component) &&
      sectionShortcut(event, editor, sectionPick, setSectionPick)
    ) {
      return;
    }
    if (!(playing || component)) {
      escapeSelection(event, editor);
      canvasShortcut(event, editor);
      zoom.onKeyDown(event);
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
      // The CMS takes the page settings' room (PageCanvasEditor.css).
      data-view={view}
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
      <PageBuilderHeader
        cms={cms}
        editingComponent={view === "component"}
        editor={editor}
        onClose={onClose}
        sanity={sanity}
        title={frame.body || "Page"}
        zoom={zoom}
      />
      <PageLeftPanel
        editor={editor}
        onInsert={insert}
        onOpenCollection={setCollectionId}
      />
      <PanelEdge label="component library" panels={widths} side="left" />
      <main className="page-builder__main" ref={canvasRef}>
        {cms && cmsOpen && view === "cms" ? (
          <CmsCollectionView
            brandDoc={editor.doc}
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
            onPointerDown={(event) =>
              pickOnCanvas(event, playing, editor.page.sections, {
                deselect: () => setSelected(null),
                pickSection: setSectionPick,
              })
            }
            onPointerLeave={canvasMarks.leave}
            onPointerMove={canvasMarks.move}
          >
            <SectionAddButton
              disabled={playing}
              hovered={canvasMarks.hovered}
              onAdd={(value, after) =>
                insertSection(
                  editor,
                  value,
                  (id) => setSectionPick({ id, x: 0, y: 0 }),
                  after
                )
              }
              sections={editor.page.sections}
            />
            <div
              {...(playing
                ? {}
                : libraryDrop(
                    Boolean(editor.layout.grid?.enabled),
                    insert,
                    (id, cell) => {
                      const { grid } = editor.layout;
                      if (
                        !(grid && editor.elements.some((el) => el.id === id))
                      ) {
                        return;
                      }
                      const placed = grid.cells[id];
                      editor.setGrid({
                        ...grid,
                        cells: {
                          ...grid.cells,
                          [id]: {
                            ...cell,
                            columnSpan: placed?.columnSpan ?? 1,
                            rowSpan: placed?.rowSpan ?? 1,
                          },
                        },
                      });
                    }
                  ))}
              className="page-builder__screen"
              style={
                zoom.zoom && !playing
                  ? { flex: "none", width: editor.layout.width * zoom.zoom }
                  : { maxWidth: editor.layout.width }
              }
            >
              {playing ? (
                <CmsPreviewPage page={editor.layout}>
                  {(bound) => (
                    <PagePlayback page={bound} paletteStyle={paletteStyle} />
                  )}
                </CmsPreviewPage>
              ) : (
                // Items in sections carry their ids here, to be picked.
                <ElementPickContext.Provider value>
                  <PageCanvasStage
                    editing={typing.editing}
                    onBoxes={editor.setBoxes}
                    onDuplicate={editor.duplicateSelected}
                    onEdited={typing.done}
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
                    zoom={zoom.zoom ?? undefined}
                  />
                </ElementPickContext.Provider>
              )}
            </div>
          </div>
        ) : null}
      </main>
      {/* The page's settings say nothing about a collection: hidden while
          the CMS is open, which takes their width. */}
      <PageRightPanel
        editor={editor}
        onEditComponent={openComponent}
        view={view}
        widths={widths}
      />
    </div>
  );
  return (
    <SectionSelectionContext.Provider value={sectionSelection}>
      <LayerDragProvider move={editor.moveLayer}>
        <CanvasLayerPick.Provider
          value={{
            pick: (variant, lid) => setPicked({ lid, variant }),
            picked,
          }}
        >
          {builder}
        </CanvasLayerPick.Provider>
        {menu && editor.selected ? (
          <PageCanvasMenu
            at={menu}
            editor={editor}
            onClose={() => setMenu(null)}
            onEditComponent={openComponent}
          />
        ) : null}
      </LayerDragProvider>
    </SectionSelectionContext.Provider>
  );
}
