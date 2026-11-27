import {
  Command as CommandIcon,
  ImageIcon,
  Palette,
  Redo2,
  Sparkles,
  Type,
  Undo2,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { sizeFromTitle } from "../../../config/adLayout";
import { isVisitorText, withVisitorText } from "../../../config/visitorText";
import { portfolioService } from "../../services/portfolioService";
import type { BoardItem } from "../../types";
import { useActiveBrand } from "../brand/ActiveBrand";
import { ColorWell } from "../ColorWell";
import { isDrawingConfig } from "../drawing/drawing";
import { requestHistory } from "../hooks/historyRequest";
import { isSvgUrl } from "../io/affinity";
import { onSvgEdit } from "../io/svgEditEvents";
import { BrandDock } from "../panels/BrandDock";
import { useShortcuts } from "../shortcuts/useShortcuts";
import { StackPanelFor } from "../stack/StackPanel";
import type { StudioComposition } from "../studio/composition";
import { openSvgEditor } from "../svgEditor/svgEditorEvents";
import { imageOf } from "../tools/itemContext";
import { Artboard, ArtboardSize } from "./Artboard";
import { BrandPanel } from "./BrandPanel";
import { ContextBar } from "./ContextBar";
import { ComponentsSection } from "./components/ComponentsSection";
import { useComponentScreen } from "./components/componentScreen";
import { useComponents } from "./components/useComponents";
import { layersOf, newImage, newShape } from "./creativeModel";
import { EditorOverlays } from "./EditorOverlays";
import { ExportMenu } from "./ExportMenu";
import { frameSizeOf, frameStudioProps, useFrameStudio } from "./frameStudio";
import { GenerateImage } from "./GenerateImage";
import { useLayerMenu } from "./LayerMenu";
import { LayersList } from "./LayersList";
import { MultiBar } from "./MultiBar";
import { PanelEdge } from "./PanelEdge";
import { ShapePicker } from "./ShapePicker";
import { useLayerSelection } from "./selection";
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
}

const aspectOf = (url: string): Promise<number> =>
  new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img.naturalWidth / img.naturalHeight || 1);
    img.onerror = () => resolve(1);
    img.src = url;
  });

/**
 * An SVG edited inside a component's own editor, saved to storage so the
 * layer can point at it. The component's own save (Done) carries that url
 * into the component, so every copy follows — the board never sees the
 * temporary layer as one of its items. A fresh name each time, so one edit
 * never overwrites the picture another layer still shows.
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

/** The background's fill colour, or transparent when there is none. */
const backgroundFillOf = (background: BoardItem | null): string =>
  background && isDrawingConfig(background.config)
    ? (background.config.fill ?? "#00000000")
    : "#00000000";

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
  componentScreen,
  frameId,
  items,
  onChange,
  onAddComposition,
  onClose,
  onDropFiles,
  onDesignPage,
}: CreativeEditorProps) {
  const selection = useLayerSelection();
  const panelWidths = usePanelWidths();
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
  const kitDoc = useActiveBrand()?.kit?.resolvedDoc ?? null;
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
  const layerMenu = useLayerMenu({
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
    onClose,
    panels: panelWidths,
  });

  // An SVG edited on one of this component screen's temporary layers. The
  // board answers for its own items; this editor answers only for the copies
  // it holds, and puts the saved picture on the layer.
  useEffect(
    () =>
      onSvgEdit(
        async (itemId, svg) => {
          const url = await uploadEditedSvg(itemId, svg);
          onChange(
            latestItems.current.map((item) =>
              item.id === itemId
                ? { ...item, imageUrl: url, thumbUrl: url }
                : item
            )
          );
        },
        (itemId) =>
          Boolean(componentScreen) &&
          latestItems.current.some((item) => item.id === itemId)
      ),
    [componentScreen, onChange]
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
  const setBackground = (fill: string) => {
    if (background && isDrawingConfig(background.config)) {
      patch(background.id, {
        config: { ...background.config, fill } as unknown as Record<
          string,
          unknown
        >,
      });
      return;
    }
    const rect = newShape(frame, items, "rect", fill);
    const lowest = Math.min(...layers.map((l) => l.z), rect.z);
    onChange([
      ...items,
      {
        ...rect,
        height: frame.height,
        width: frame.width,
        x: frame.x,
        y: frame.y,
        z: lowest - 1,
      },
    ]);
  };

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
      <PanelEdge panels={panelWidths} side="right" />
      <header className="creative__header">
        <div className="creative__title">
          <strong>{name}</strong>
          <ArtboardSize
            componentScreen={componentScreen}
            frame={frame}
            items={items}
            onChange={onChange}
          />
        </div>
        <div className="creative__actions">
          <PageBuilderButton
            empty={layers.length === 0}
            onOpen={onDesignPage}
          />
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
          <ExportMenu
            frame={frame}
            items={items}
            layers={layers}
            name={name}
            textElementFor={(id) => textEls.current.get(id) ?? null}
          />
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

      <aside className="creative__rail">
        <p className="creative__label">Add</p>
        <div className="creative__adds">
          <button
            className="creative__add"
            onClick={() => cmd.text("headline")}
            title="Headline (T)"
            type="button"
          >
            <Type size={16} /> Headline
          </button>
          <button
            className="creative__add"
            onClick={() => cmd.text("body")}
            title="Body text (⇧T)"
            type="button"
          >
            <Type size={13} /> Body text
          </button>
          <ShapePicker onPick={cmd.shape} />
          <button
            aria-pressed={showBrand}
            className="creative__add"
            onClick={() => setShowBrand((v) => !v)}
            type="button"
          >
            <ImageIcon size={16} /> Images
          </button>
          <button
            aria-pressed={showGenerate}
            className="creative__add"
            onClick={() => setShowGenerate((v) => !v)}
            type="button"
          >
            <Sparkles size={16} /> Generate
          </button>
          <button
            aria-pressed={studio !== null}
            className="creative__add"
            onClick={() => setStudio((v) => (v ? null : "gradient"))}
            title="Backgrounds, patterns, shapes, color and type (⇧S)"
            type="button"
          >
            <Palette size={16} /> Studio
          </button>
        </div>
        {showGenerate ? (
          <GenerateImage
            background={background}
            frame={frame}
            items={items}
            layers={layers}
            onChange={(next, id) => {
              onChange(next);
              setSelectedId(id);
            }}
          />
        ) : null}
        <div className="creative__background">
          <ColorWell
            bindPalette
            label="Background"
            onChange={setBackground}
            value={backgroundFillOf(background)}
          />
          <span>Background</span>
        </div>
        <p className="creative__hint">
          Drop image files on the artboard to add them.
        </p>
        <ComponentsSection chosen={chosen} comps={comps} onEdit={screen.open} />
        <p className="creative__label">Layers</p>
        <LayersList
          layers={layers}
          onDrop={cmd.dropInList}
          onSelect={selection.select}
          selectedIds={selection.ids}
        />
      </aside>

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

      <BrandPanel
        frame={frame}
        items={items}
        layers={layers}
        onChange={onChange}
        onSelect={setSelectedId}
      />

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
        <BrandDock
          onClose={() => setShowBrand(false)}
          onInsert={(image) =>
            void aspectOf(image.imageUrl).then((aspect) =>
              cmd.add(newImage(frame, items, image.imageUrl, aspect))
            )
          }
        />
      ) : null}
    </div>
  );
}

function PageBuilderButton({
  empty,
  onOpen,
}: {
  empty: boolean;
  onOpen?: () => void;
}) {
  if (!(empty && onOpen)) {
    return null;
  }
  return (
    <button className="creative__button" onClick={onOpen} type="button">
      Page builder
    </button>
  );
}
