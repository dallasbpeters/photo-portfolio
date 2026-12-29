import { Command as CommandIcon, Redo2, Undo2, X } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { sizeFromTitle } from "../../config/adLayout";
import { isVisitorText, withVisitorText } from "../../config/visitorText";
import { boardsApi, portfolioService } from "../../services/portfolioService";
import type { BoardItem } from "../../types";
import { useActiveBrand } from "../brand/ActiveBrand";
import { requestHistory } from "../hooks/historyRequest";
import { isSvgUrl } from "../io/affinity";
import { applySvgWriteback } from "../io/applySvgWriteback";
import { onSvgEdit } from "../io/svgEditEvents";
import { BrandDock, type BrandDockInsert } from "../panels/BrandDock";
import { useShortcuts } from "../shortcuts/useShortcuts";
import { StackPanelFor } from "../stack/StackPanel";
import type { StudioComposition } from "../studio/composition";
import { openSvgEditor } from "../svgEditor/svgEditorEvents";
import { imageOf } from "../tools/itemContext";
import { AirtableButton } from "./AirtablePanel";
import { Artboard } from "./Artboard";
import { ArtboardSize } from "./ArtboardSize";
import { aspectOf, placeAirtableCell } from "./airtablePlace";
import { BrandPanel } from "./BrandPanel";
import { ContextBar } from "./ContextBar";
import { CreativeRail } from "./CreativeRail";
import { useComponentScreen } from "./components/componentScreen";
import { useComponents } from "./components/useComponents";
import { layersOf, newImage } from "./creativeModel";
import { EditorOverlays } from "./EditorOverlays";
import { ExportMenu } from "./ExportMenu";
import { backgroundColorOf, withBackground } from "./frameBackground";
import { frameSizeOf, frameStudioProps, useFrameStudio } from "./frameStudio";
import { groundBehind } from "./groundBehind";
import { useLayerMenu } from "./LayerMenu";
import { LogoSection } from "./LogoSection";
import { MultiBar } from "./MultiBar";
import { PageBuilderButton } from "./PageBuilderButton";
import { PanelEdge } from "./PanelEdge";
import { PanelToggles } from "./PanelToggles";
import { useLayerSelection } from "./selection";
import { useAirtable } from "./useAirtable";
import { useEditorCommands } from "./useEditorCommands";
import { usePanelWidths } from "./usePanelWidths";
import "./CreativeEditor.css";

/**
 * A frame, opened as a design: the artboard full screen, with text, shapes and
 * brand images to place, a layers list, snapping, and PNG export at the ad's
 * real size. Every change is a board change, so undo (⌘Z, or the header's
 * Undo and Redo) is the board's history.
 */

export interface CreativeEditorProps {
  /** More buttons for the top bar, before Export (FrameDesignScreen's Print). */
  actions?: ReactNode;
  /**
   * The board these items are saved to, when this editor saves them itself
   * (ownsItems: the client area). A recolored or edited SVG then goes to the
   * server's SVG write-back: the board save keeps a layer's source as it
   * was, so a new picture sent that way would be dropped.
   */
  boardId?: string;
  /**
   * The copy this editor opens for editing, as a component's own screen
   * (ComponentEditorHost): it opens the copy at once and closes when the
   * editing ends, Done or Cancel.
   */
  componentScreen?: string;
  frameId: string;
  items: BoardItem[];
  onAddComposition?: (composition: StudioComposition) => void;
  onChange: (next: BoardItem[]) => void;
  onClose: () => void;
  onDesignPage?: () => void;
  onDropFiles?: (files: File[], point: { x: number; y: number }) => void;
  /**
   * No board behind this editor (FrameDesignScreen in the client area): it
   * saves an edited SVG onto its own layers, as a component screen does.
   */
  ownsItems?: boolean;
  /**
   * Beside the artboard's name: a card's Front and Back switch, where the
   * design has two sides (FrameDesignScreen).
   */
  sides?: ReactNode;
}

/**
 * An SVG edited in a component's own editor, saved to storage for the layer
 * to point at; Done carries it into the component. A fresh name each time.
 */
const uploadEditedSvg = async (
  itemId: string,
  svg: string
): Promise<string> => {
  const file = new File([svg], `svg-${itemId}-${Date.now()}.svg`, {
    type: "image/svg+xml",
  });
  const { url } = await portfolioService.uploadImageFile(
    file,
    undefined,
    "boards/uploads"
  );
  return url;
};

/** The bottom layer, when it is a shape covering the whole artboard. */
const backgroundOf = (
  frame: BoardItem,
  layers: BoardItem[]
): BoardItem | null => {
  const [bottom] = layers;
  return bottom &&
    bottom.kind === "drawing" &&
    bottom.x <= frame.x &&
    bottom.y <= frame.y &&
    bottom.x + bottom.width >= frame.x + frame.width &&
    bottom.y + bottom.height >= frame.y + frame.height
    ? bottom
    : null;
};

/** Opens the SVG editor on a layer that shows an SVG; none for any other. */
const svgEditorFor = (layer: BoardItem): (() => void) | undefined => {
  const url = imageOf(layer);
  if (!(url && isSvgUrl(url))) {
    return;
  }
  return () => {
    const anchor = document.querySelector(
      `[data-layer-id="${CSS.escape(layer.id)}"]`
    );
    if (anchor instanceof HTMLElement) {
      openSvgEditor({ anchor, itemId: layer.id, url });
    }
  };
};

export function CreativeEditor({
  boardId,
  componentScreen,
  frameId,
  items,
  onChange,
  onAddComposition,
  onClose,
  onDropFiles,
  onDesignPage,
  ownsItems = false,
  sides,
  actions,
}: CreativeEditorProps) {
  const selection = useLayerSelection();
  // Each side at most a quarter of the window, so a laptop keeps the artboard.
  const widths = usePanelWidths(undefined, 0.25);
  // One side, on the left: a strip of icons, and the panel the picked one
  // opens beside it (CreativeRail.tsx). Closed, the strip stays.
  const panelWidths = {
    ...widths,
    style: {
      gridTemplateColumns: `${widths.panels.leftOpen ? `calc(var(--rail-strip) + ${widths.panels.left}px)` : "var(--rail-strip)"} minmax(0, 1fr) 0`,
    },
  };
  const selectedId = selection.primary;
  const setSelectedId = (id: string | null) => selection.select(id);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showBrand, setShowBrand] = useState(false);
  const [showGenerate, setShowGenerate] = useState(false);
  const [overlay, setOverlay] = useState<"palette" | "shortcuts" | null>(null);
  const {
    editId,
    fillWithStudio,
    retarget,
    setStudio,
    studio,
    studioEditorFor,
  } = useFrameStudio();
  const textEls = useRef(new Map<string, HTMLElement>());
  const latestItems = useRef(items);
  latestItems.current = items;
  const activeKit = useActiveBrand()?.kit ?? null;
  const kitDoc = activeKit?.resolvedDoc ?? null;
  const palette = kitDoc?.palette ?? [];

  const frame = items.find((item) => item.id === frameId);
  const layers = frame ? layersOf(frame, items) : [];
  const selected = layers.find((l) => l.id === selectedId) ?? null;
  const background = frame ? backgroundOf(frame, layers) : null;

  const cmd = useEditorCommands({
    background,
    brandFill: palette[0]?.value ?? "#e5e5e5",
    frame,
    items,
    kitDoc,
    layers,
    logoKit:
      activeKit && kitDoc ? { id: activeKit.id, logos: kitDoc.logos } : null,
    onChange,
    selection,
    setEditingId,
    ui: {
      close: onClose,
      openPalette: () => setOverlay("palette"),
      openShader: () => setStudio("shader"),
      openShortcuts: () => setOverlay("shortcuts"),
      openStudio: () => setStudio("gradient"),
      toggleGenerate: () => setShowGenerate((v) => !v),
      toggleImages: () => setShowBrand((v) => !v),
      togglePanel: panelWidths.toggle,
    },
  });
  const { chosen, patch, patchMany } = cmd;
  // Linked layers update from Airtable even with its panel closed.
  const air = useAirtable({ items, layers, onChange });
  /** A brand picture or logo onto the artboard, at its own shape. */
  const placeImage = (image: BrandDockInsert) => {
    if (!frame) {
      return;
    }
    void aspectOf(image.imageUrl).then((aspect) =>
      cmd.add({
        ...newImage(frame, items, image.imageUrl, aspect),
        ...(image.config ? { config: image.config } : {}),
      })
    );
  };
  /**
   * A cell from the brand's Airtable table, linked: it fills the selected
   * layer of its kind, or comes in as a new one (AirtableSection.tsx).
   */
  const layerMenu = useLayerMenu({
    commands: cmd.commands,
    layers,
    onSelect: selection.setIds,
    onShader: () => setStudio("shader"),
    onStack: (ids) => {
      selection.setIds(ids);
      cmd.stack(ids);
    },
    onUnstack: (id) => cmd.removeMany([id]),
    onVisitorText: (item) =>
      cmd.patch(item.id, {
        config: withVisitorText(item, !isVisitorText(item)),
      }),
    selectedIds: selection.ids,
    svgEditorFor,
  });
  const comps = useComponents({
    frame,
    items,
    keepPlacement: Boolean(componentScreen),
    onChange,
    select: selection.setIds,
  });
  const screen = useComponentScreen({
    comps,
    copyId: componentScreen,
    items,
    onChange,
    onClose,
    panels: panelWidths,
    selected,
  });

  // An SVG edited on one of this component screen's temporary layers. The
  // board answers for its own items; this editor answers only for the copies
  // it holds, and puts the saved picture on the layer.
  useEffect(
    () =>
      onSvgEdit(
        async (itemId, svg) => {
          const url = await uploadEditedSvg(itemId, svg);
          if (boardId && !componentScreen) {
            const writeback = await boardsApi.writebackSvgAt(
              boardId,
              itemId,
              url
            );
            onChange(
              latestItems.current.map((item) =>
                item.id === itemId
                  ? applySvgWriteback(boardId, item, writeback)
                  : item
              )
            );
            return;
          }
          onChange(
            latestItems.current.map((item) =>
              item.id === itemId
                ? { ...item, imageUrl: url, thumbUrl: url }
                : item
            )
          );
        },
        (itemId) =>
          (ownsItems || Boolean(componentScreen)) &&
          latestItems.current.some((item) => item.id === itemId)
      ),
    [boardId, componentScreen, onChange, ownsItems]
  );

  // Keys, caught before the board's own so a Delete here never reaches the
  // board's selection. Esc lets go of the selection, then closes the editor.
  useShortcuts(cmd.commands, {
    onEscape: () =>
      selection.primary || chosen.length
        ? setSelectedId(null)
        : screen.finish(),
    // The palette and sheet close themselves; the Studio closes on Esc here.
    onPausedEscape: () => (overlay ? setOverlay(null) : setStudio(null)),
    // A component's own screen over this one has the keys while it is open.
    paused: overlay !== null || studio !== null || screen.paused,
  });

  if (!frame) {
    return null;
  }

  const name = frame.body?.trim() || "Untitled frame";
  // The Background colour is the frame's own (frameBackground.ts).
  const setBackground = (fill: string) =>
    cmd.write(withBackground(latestItems.current, frame, background, fill));

  return (
    <div
      aria-label={`Design ${name}`}
      aria-modal
      className={screen.className}
      data-frame-editor=""
      role="dialog"
      style={screen.style}
    >
      {layerMenu.menu}
      <StackPanelFor
        count={chosen.length}
        item={selected}
        items={items}
        onChange={onChange}
      />
      <PanelEdge panels={panelWidths} side="left" />
      <header className="creative__header">
        <div className="creative__title">
          <strong>{name}</strong>
          <ArtboardSize
            componentScreen={componentScreen}
            frame={frame}
            items={items}
            onChange={onChange}
          />
          {sides}
        </div>
        <div className="creative__actions">
          <PageBuilderButton
            empty={layers.length === 0}
            onOpen={onDesignPage}
          />
          <PanelToggles panels={panelWidths} />
          <div className="creative__history">
            <button
              aria-label="Undo"
              className="creative__button creative__button--icon"
              onClick={() => requestHistory(false)}
              title="Undo (⌘Z)"
              type="button"
            >
              <Undo2 size={15} />
            </button>
            <button
              aria-label="Redo"
              className="creative__button creative__button--icon"
              onClick={() => requestHistory(true)}
              title="Redo (⇧⌘Z)"
              type="button"
            >
              <Redo2 size={15} />
            </button>
          </div>
          <button
            aria-label="Command palette"
            className="creative__button creative__button--icon"
            onClick={() => setOverlay("palette")}
            title="Command palette (⌘K) · shortcuts (?)"
            type="button"
          >
            <CommandIcon size={15} />
          </button>
          <AirtableButton
            air={air}
            items={items}
            onChange={onChange}
            onPlace={(place) =>
              placeAirtableCell(place, {
                add: cmd.add,
                frame,
                items,
                kitDoc,
                patch,
                selected,
              })
            }
            selected={selected}
          />
          {actions}
          <ExportMenu
            frame={frame}
            items={items}
            layers={layers}
            name={name}
            textElementFor={(id) => textEls.current.get(id) ?? null}
          />
          {componentScreen ? (
            <button
              className="creative__button"
              onClick={onClose}
              type="button"
            >
              Cancel
            </button>
          ) : null}
          <button
            className="creative__button creative__button--primary"
            onClick={screen.finish}
            type="button"
          >
            <X size={15} />
            Done
          </button>
        </div>
      </header>
      {screen.bar}

      <CreativeRail
        background={background}
        backgroundFill={backgroundColorOf(frame, background)}
        brandPanel={
          <>
            <LogoSection onPlace={placeImage} />
            <BrandPanel
              frame={frame}
              items={items}
              layers={layers}
              onChange={onChange}
              onSelect={setSelectedId}
            />
          </>
        }
        chosen={chosen}
        cmd={cmd}
        comps={comps}
        frame={frame}
        items={items}
        layers={layers}
        onChange={onChange}
        onEditComponent={screen.open}
        onSelect={setSelectedId}
        panels={panelWidths}
        selection={selection}
        setBackground={setBackground}
        setShowBrand={setShowBrand}
        setShowGenerate={setShowGenerate}
        setStudio={setStudio}
        showBrand={showBrand}
        showGenerate={showGenerate}
        studio={studio}
      />

      <main className="creative__main">
        {chosen.length > 1 ? (
          <MultiBar
            layers={chosen}
            onClear={() => selection.select(null)}
            onDelete={() => cmd.removeMany(chosen.map((l) => l.id))}
            onDuplicate={() => cmd.copyMany(chosen)}
            onGroupVectors={cmd.vector.group}
            onPatch={patchMany}
            onShader={() => setStudio("shader")}
            onStack={() => cmd.stack()}
            onToBoard={() => cmd.toBoard(chosen)}
          />
        ) : null}
        {chosen.length <= 1 && selected ? (
          <ContextBar
            frame={frame}
            groundBehind={groundBehind(selected, layers, frame)}
            item={selected}
            onDelete={() => cmd.removeMany([selected.id])}
            onDuplicate={() => cmd.copyMany([selected])}
            onEditInStudio={studioEditorFor(selected)}
            onEditSvg={svgEditorFor(selected)}
            onFillFromStudio={() => fillWithStudio(selected)}
            onOutline={cmd.outline}
            onPatch={(next) => patch(selected.id, next)}
            onReorder={(how) => cmd.order(selected.id, how)}
            onShader={() => setStudio("shader")}
            onToBoard={() => cmd.toBoard([selected])}
            onVector={cmd.vector}
          />
        ) : null}
        {chosen.length === 0 ? (
          <div className="creative__bar creative__bar--empty">
            Select a layer to style it, ⇧-click or drag a box to select several.
            Double-click text to edit. Arrows nudge, ⇧ for 10. ⌥-drag to
            duplicate, hold ⌘ to drag without snapping.
          </div>
        ) : null}
        <Artboard
          editingId={editingId}
          frame={frame}
          layers={layers}
          onCommit={patch}
          onCommitMany={patchMany}
          onCopyMoved={cmd.copyMoved}
          onDropFiles={onDropFiles}
          onEditText={setEditingId}
          onOpenComponent={screen.open}
          onSelect={selection.select}
          onSelectMany={selection.setIds}
          onTextChange={(id, body) => patch(id, { body })}
          selectedIds={selection.ids}
          svgEditorFor={svgEditorFor}
          textRef={(id, el) => {
            if (el) {
              textEls.current.set(id, el);
            } else {
              textEls.current.delete(id);
            }
          }}
        />
      </main>

      <EditorOverlays
        commands={cmd.commands}
        onCloseOverlay={() => setOverlay(null)}
        onCloseStudio={() => setStudio(null)}
        overlay={overlay}
        studio={frameStudioProps({
          add: cmd.add,
          addComposition: onAddComposition,
          applyType: cmd.applyTypeScale,
          editId,
          fillShape: (id, url, made) => {
            // The latest shape: the picture uploads first, and the shape may
            // have been changed while it did.
            const shape = latestItems.current.find((i) => i.id === id);
            if (shape) {
              patch(id, {
                config: {
                  ...(shape.config ?? {}),
                  fillImage: url,
                  studio: made,
                },
              });
            }
          },
          frame,
          items,
          layers,
          name,
          selected: selection.ids,
          // Every frame has a size for the Studio: its ad size, or its own
          // shape at its export width, so a picture can match it exactly.
          size: sizeFromTitle(frame.body) ?? frameSizeOf(frame),
          studio,
          swap: (oldId, next) => {
            // The latest board: the new picture uploads first, and the
            // board may have changed while it did.
            onChange(
              latestItems.current.map((i) => (i.id === oldId ? next : i))
            );
            selection.select(next.id);
            retarget(next.id);
          },
          textElementFor: (id) => textEls.current.get(id) ?? null,
        })}
      />
      {showBrand ? (
        <BrandDock onClose={() => setShowBrand(false)} onInsert={placeImage} />
      ) : null}
    </div>
  );
}
