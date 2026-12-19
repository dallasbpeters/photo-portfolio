import { AnimatePresence } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  DEFAULT_IMAGE_HEIGHT,
  DEFAULT_IMAGE_WIDTH,
} from "../../../config/canvas.js";
import { OwnerAgentPanel } from "../../boards/agent/OwnerAgentPanel";
import { BoardCanvas } from "../../boards/BoardCanvas";
import { BoardProviders } from "../../boards/BoardProviders";
import { ActiveBrandProvider } from "../../boards/brand/ActiveBrand";
import { NodeStyleScope } from "../../boards/brand/NodeStyleScope";
import { SocialBrandSync } from "../../boards/brand/SocialBrandSync";
import { FloatingTools } from "../../boards/canvas/FloatingTools";
import { useColorVarsDoc } from "../../boards/colorVars/ColorVarsContext";
import { BoardLayerProviders } from "../../boards/components/BoardComponentMaker";
import { newInstance } from "../../boards/components/model";
import type { DrawStyle } from "../../boards/drawing/DrawToolbar";
import {
  DEFAULT_STROKE,
  DEFAULT_STROKE_WIDTH,
  type DrawTool,
  NO_FILL,
} from "../../boards/drawing/drawing";
import { FrameOpenProvider, frameLink } from "../../boards/FrameOpenContext";
import { useBoardHistory } from "../../boards/hooks/useBoardHistory";
import { useGraphRun } from "../../boards/hooks/useGraphRun";
import { useVideoNode, useVideoRunner } from "../../boards/hooks/useVideoNode";
import {
  PageSaveContext,
  pageSaveLabel,
} from "../../boards/pages/pageSaveStatus";
import { CommentsPanel } from "../../boards/panels/CommentsPanel";
import { ElementModal } from "../../boards/panels/ElementModal";
import { InsertPalette } from "../../boards/panels/InsertPalette";
import type { ShaderConfig } from "../../boards/shaders/shaderConfig";
import { BoardImagesContext } from "../../boards/studio/imageShelf";
import { SvgEditorHost } from "../../boards/svgEditor/SvgEditorHost";
import type { BoardComment } from "../../services/comments";
import type {
  Board,
  BoardItem,
  BoardSource,
  BoardWire,
  Photo,
} from "../../types";
import { BoardEditorDialogs } from "./BoardEditorDialogs";
import { BoardInsertPanel, type InsertTab } from "./BoardInsertPanel";
import { FrameDeepLink, FramesPanel } from "./boardEditor/FramesPanel";
import { useKitNodes } from "./boardEditor/useKitNodes";
import { CustomCursor } from "./CustomCursor";
import "./BoardEditor.css";

import { BoardHeaderActions } from "./boardEditor/BoardHeaderActions";
import { BoardHeaderPanel } from "./boardEditor/BoardHeaderPanel";
import { BoardStatusBar } from "./boardEditor/BoardStatusBar";
import { BoardToolPanel } from "./boardEditor/BoardToolPanel";
import { useBoardDocument } from "./boardEditor/useBoardDocument";
import { useBoardInserts } from "./boardEditor/useBoardInserts";
import { useBoardItemActions } from "./boardEditor/useBoardItemActions";
import { useBoardItemEdits } from "./boardEditor/useBoardItemEdits";
import { useBoardRun } from "./boardEditor/useBoardRun";
import { useBoardUploads } from "./boardEditor/useBoardUploads";
import { useBoardVectorTools } from "./boardEditor/useBoardVectorTools";
import { useDropPoint } from "./boardEditor/useDropPoint";
import { useFrameDesign } from "./boardEditor/useFrameDesign";
import { useLiveFrameRenders } from "./boardEditor/useLiveFrameRenders";
import { usePageFrameSync } from "./boardEditor/usePageFrameSync";
import { useProofMark } from "./boardEditor/useProofMark";
import { useRecipes } from "./boardEditor/useRecipes";
import { useSelectedItem } from "./boardEditor/useSelectedItem";
import { useStackedItems } from "./boardEditor/useStackedItems";

/**
 * Full-screen board editor. Saves on a debounce rather than behind a button:
 * a drag has no natural moment where a person would think to press save. The
 * unsaved marker is what makes that honest.
 */
export function BoardEditor(props: { boardId: string; onClose: () => void }) {
  // The brand provider sits above the editor, not in its render: the
  // editor's own hooks (kit nodes in the insert palette) read the brand, and
  // inside its render they saw none, so they always said to choose one.
  return (
    <ActiveBrandProvider boardId={props.boardId}>
      <BoardEditorBody {...props} />
    </ActiveBrandProvider>
  );
}

function BoardEditorBody({
  boardId,
  onClose,
}: {
  boardId: string;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const { dropPoint, viewCentreRef } = useDropPoint();
  const [board, setBoard] = useState<Board | null>(null);
  const [items, setItems] = useStackedItems();
  const [wires, setWires] = useState<BoardWire[]>([]);
  const [sources, setSources] = useState<BoardSource[]>([]);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [isPicking, setIsPicking] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [autoEditId, setAutoEditId] = useState<string | null>(null);
  /**
   * Whether the board has actually arrived.
   *
   * The save replaces the whole arrangement, and `items` starts empty — so a
   * save that runs before the load lands writes an empty board and deletes
   * every item on it. Nothing may be written until there is something to
   * compare against.
   */
  const [isLoaded, setIsLoaded] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [comments, setComments] = useState<BoardComment[]>([]);
  const [showComments, setShowComments] = useState(false);
  const [showFrames, setShowFrames] = useState(false);
  const [showAgent, setShowAgent] = useState(false);
  const selectionRef = useRef<string[]>([]);
  const [isInserting, setIsInserting] = useState(false);
  /**
   * The selection waiting to be named, or null. Held here, not in the modal:
   * what is saved should be what was chosen when it was chosen.
   */
  const [elementDraft, setElementDraft] = useState<{
    description: string;
    images: string[];
  } | null>(null);
  /** The insert panel's tab: an element named, or Collections from the rail. */
  const [pickAt, setPickAt] = useState<InsertTab | undefined>();
  const history = useBoardHistory();
  const [drawTool, setDrawTool] = useState<DrawTool | null>(null);
  const selection = useSelectedItem(items);
  const [drawStyle, setDrawStyle] = useState<DrawStyle>({
    fill: NO_FILL,
    stroke: DEFAULT_STROKE,
    strokeWidth: DEFAULT_STROKE_WIDTH,
  });

  // Saved items are keyed by id, unsaved by their creation key; both survive edits.
  const keyOf = useCallback((item: BoardItem) => item.id, []);

  const {
    attachSource,
    change,
    close,
    displayName,
    changeConfig,
    changeWires,
    detachSource,
    isStale,
    pending,
    publicUrl,
    publish,
    rename,
    save,
    saveColorVars,
  } = useBoardDocument({
    board,
    boardId,
    history,
    isDirty,
    isLoaded,
    items,
    setBoard,
    setComments,
    setDrawTool,
    setIsDirty,
    setIsInserting,
    setIsLoaded,
    setIsPublishing,
    setIsSaving,
    setItems,
    setPhotos,
    setSources,
    setWires,
    sources,
    wires,
  });

  const { proofMark } = useProofMark(items, change, dropPoint);
  const { addKitNode, kitNodes } = useKitNodes({ change, dropPoint, items });
  const { applyRun, createFromPort, flushBeforeRun } = useBoardRun({
    items,
    pending,
    save,
    setIsDirty,
    setItems,
    setWires,
    wires,
  });

  const videoRun = useVideoRunner(boardId, items, wires, change);
  const graphRun = useGraphRun({
    beforeRun: flushBeforeRun,
    boardId,
    items,
    onPatch: applyRun,
    runVideo: videoRun,
    wires,
  });

  useEffect(() => {
    if (graphRun.error) {
      toast.error(graphRun.error);
    }
  }, [graphRun.error]);
  const runNode = useVideoNode(items, videoRun, graphRun.runNode);

  const { placeRecipe, recipes, saveRecipe, uses } = useRecipes({
    board,
    boardId,
    dropPoint,
    flush: flushBeforeRun,
    items,
    setItems,
    setWires,
  });

  const {
    addElement,
    addExternal,
    addSvg,
    addFrame,
    addNode,
    addPhoto,
    addShader,
    addWritable,
    autoArrange,
    beginElement,
    exportItem,
    groupIntoFrame,
  } = useBoardInserts({
    boardId,
    change,
    dropPoint,
    items,
    setAutoEditId,
    setElementDraft,
    setIsPicking,
    viewCentreRef,
    wires,
  });

  const { dropFiles, importSvg, pendingSvg, setPendingSvg } = useBoardUploads({
    change,
    items,
  });
  const addShaderRef = useRef<
    ((stack: ShaderConfig, fromItemId: string | null) => void) | null
  >(null);
  const frameDesign = useFrameDesign(
    items,
    change,
    dropFiles,
    dropPoint,
    selection.item,
    (stack, fromItemId) => addShaderRef.current?.(stack, fromItemId),
    wires
  );
  const {
    addDrawing,
    addMaskStroke,
    changeMask,
    copyFrameToBoard,
    dropImage,
    removeVersion,
    trainOnFrame,
  } = useBoardItemEdits({
    boardId,
    change,
    items,
    navigate,
    setDrawTool,
    setIsDirty,
    setItems,
    wires,
  });

  const {
    bringToFront,
    shaderActions,
    canvaTarget,
    openSendToCanva,
    resolveComment,
    sendToBack,
    sendVersions,
    setCanvaTarget,
  } = useBoardItemActions({
    addExternal,
    boardId,
    change,
    dropPoint,
    items,
    setComments,
    wires,
  });
  const { addShaderStack, editorNode, itemTools, openEditor } =
    useBoardVectorTools({
      boardId,
      graphRun,
      items,
      pending,
      save,
      setIsDirty,
      setItems,
      setWires,
    });
  addShaderRef.current = (stack, fromItemId) =>
    void addShaderStack(stack, fromItemId);
  const framePreviews = useLiveFrameRenders({
    items,
    pending,
    save,
    setItems,
    wires,
  });
  usePageFrameSync({ boardId, items, wires });
  const colors = useColorVarsDoc(
    board?.colorVars,
    pending,
    change,
    saveColorVars
  );
  return (
    <BoardProviders boardId={boardId} colors={colors} items={items}>
      <SocialBrandSync change={change} items={items} />
      <CustomCursor cursorColor="#9100FF" userName={displayName} />
      <div
        className="board"
        data-editing={editorNode ? "" : undefined}
        data-surface="board"
      >
        {!frameDesign.designer && (
          <>
            <BoardStatusBar
              isDirty={isDirty}
              isSaving={isSaving}
              onRename={() => void rename()}
              onSwitch={(to) => void close(() => navigate(to))}
              title={board?.title ?? "Board"}
            />

            <BoardHeaderPanel>
              <BoardHeaderActions
                board={board}
                commentCount={comments.length}
                hasNodes={items.some((item) => item.kind === "op")}
                isPublishing={isPublishing}
                isRunning={graphRun.isRunning}
                items={items}
                onCancelRun={() => graphRun.cancel()}
                onClose={() => void close(onClose)}
                onPublish={() => void publish(!board?.isPublic)}
                onRun={() => void graphRun.runBoard()}
                onToggleAgent={() => setShowAgent((open) => !open)}
                onToggleComments={() => setShowComments((open) => !open)}
                onToggleFrames={() => setShowFrames((open) => !open)}
                publicUrl={publicUrl}
                showAgent={showAgent}
                showComments={showComments}
                showFrames={showFrames}
              />
            </BoardHeaderPanel>
          </>
        )}

        <div className="board__overlays" data-board-overlays>
          <BoardImagesContext.Provider value={frameDesign.pictures}>
            <FloatingTools
              drawStyle={drawStyle}
              drawTool={drawTool}
              items={items}
              onConfigChange={changeConfig}
              onMaskChange={changeMask}
              onStyle={setDrawStyle}
              onTool={setDrawTool}
              selected={selection.item}
              shaderActions={shaderActions}
              wires={wires}
            />
          </BoardImagesContext.Provider>
          <BoardToolPanel
            onAddFrame={addFrame}
            onAddNode={addNode}
            onAddShader={addShader}
            onAddSvg={addSvg}
            onAddWritable={addWritable}
            onInsertImage={addExternal}
            onTogglePicker={(at) => {
              setPickAt(at);
              setIsPicking((open) => Boolean(at) || !open);
            }}
            pageDock={frameDesign.pageDock}
          />
          {/* Frame actions, and its link once published (nothing to open). */}
          <FrameOpenProvider
            designFrame={frameDesign.designFrame}
            duplicateFrame={frameDesign.duplicateFrame}
            fitFrame={frameDesign.fitFrame}
            frameImage={frameDesign.frameImage}
            linkFor={(id) => frameLink(publicUrl, items, id)}
            onTrainOnFrame={(id) => void trainOnFrame(id)}
            resetScale={frameDesign.resetScale}
          >
            <NodeStyleScope>
              <BoardLayerProviders
                {...{ items, selectionRef }}
                onChange={change}
              >
                <BoardCanvas
                  autoEditId={autoEditId}
                  boardId={boardId}
                  comments={comments}
                  drawStyle={drawStyle}
                  drawTool={drawTool}
                  framePreviews={framePreviews}
                  items={items}
                  keyOf={keyOf}
                  onAddEffects={itemTools.addEffects}
                  onArrangeFrame={autoArrange}
                  onBringToFront={bringToFront}
                  onCancel={graphRun.cancel}
                  onChange={change}
                  onConfigChange={changeConfig}
                  onCopyFrame={(frames, to) =>
                    void copyFrameToBoard(frames, to)
                  }
                  onCreateFromPort={createFromPort}
                  onDraw={addDrawing}
                  onDrawTool={setDrawTool}
                  onDropFiles={(files, point) => void dropFiles(files, point)}
                  onDropImage={dropImage}
                  onEditImage={openEditor}
                  onExportItem={(itemId) => void exportItem(itemId)}
                  onGroupIntoFrame={groupIntoFrame}
                  onMaskStroke={addMaskStroke}
                  onMockup={itemTools.mockupCard}
                  onOpenInAffinity={itemTools.openInAffinity}
                  onProofMark={(id) => void proofMark(id)}
                  onRemoveVersion={(itemId, index) =>
                    void removeVersion(itemId, index)
                  }
                  onRun={(itemId, force) => void runNode(itemId, force)}
                  onSaveElement={beginElement}
                  onSaveRecipe={(chosen, name) => void saveRecipe(chosen, name)}
                  onSelectionChange={selection.select}
                  onSendToBack={sendToBack}
                  onSendToCanva={openSendToCanva}
                  onSendVersions={sendVersions}
                  onVectorize={itemTools.vectorize}
                  onWiresChange={changeWires}
                  recipeUses={uses}
                  selectionRef={selectionRef}
                  viewCentreRef={viewCentreRef}
                  wires={wires}
                />
              </BoardLayerProviders>
            </NodeStyleScope>
            <PageSaveContext.Provider
              value={pageSaveLabel(isStale, isSaving, isDirty)}
            >
              {frameDesign.designer}
            </PageSaveContext.Provider>
          </FrameOpenProvider>

          <BoardEditorDialogs
            canvaTarget={canvaTarget}
            onCloseCanva={() => setCanvaTarget(null)}
            onDismissSvg={() => setPendingSvg(null)}
            onImportSvg={importSvg}
            pendingSvg={pendingSvg}
          />

          {showAgent ? (
            <OwnerAgentPanel
              boardId={boardId}
              change={change}
              changeWires={changeWires}
              frameImage={frameDesign.frameImage}
              onClose={() => setShowAgent(false)}
              pending={pending}
              runNode={runNode}
              selectionRef={selectionRef}
            />
          ) : null}

          {showFrames ? (
            <FramesPanel
              items={items}
              onChange={change}
              onClose={() => setShowFrames(false)}
              onOpen={frameDesign.designFrame}
            />
          ) : null}
          <FrameDeepLink
            isLoaded={isLoaded}
            items={items}
            onOpen={frameDesign.designFrame}
          />

          {showComments ? (
            <CommentsPanel
              comments={comments}
              items={items}
              onClose={() => setShowComments(false)}
              onResolve={(commentId, resolved) =>
                void resolveComment(commentId, resolved)
              }
            />
          ) : null}

          {isInserting ? (
            <InsertPalette
              nodes={kitNodes}
              onChoose={(action) => {
                setIsInserting(false);
                if (action.kind === "recipe") {
                  void placeRecipe(action.recipeId);
                  return;
                }
                if (action.kind === "component") {
                  void addKitNode(action.componentId);
                } else if (action.kind === "writable") {
                  addWritable(action.writable);
                } else if (action.kind === "frame") {
                  addFrame();
                } else if (action.kind === "node") {
                  addNode(action.nodeType);
                } else if (action.kind === "shader") {
                  addShader(action.name);
                } else {
                  // Images need a source chosen, so the palette hands over.
                  setIsPicking(true);
                }
              }}
              onDismiss={() => setIsInserting(false)}
              recipes={recipes}
            />
          ) : null}

          <AnimatePresence>
            {isPicking ? (
              <BoardInsertPanel
                initialTab={pickAt}
                key={pickAt}
                onAddComponent={(component) => {
                  const instance = newInstance(
                    component,
                    dropPoint(items, component.width, component.height),
                    items
                  );
                  change([...items, instance]);
                  selection.select([instance.id]);
                  setIsPicking(false);
                }}
                onAddElement={(element) => {
                  addElement(element);
                  setIsPicking(false);
                }}
                onAddExternal={addExternal}
                onAddFiles={(files) =>
                  void dropFiles(
                    files,
                    dropPoint(items, DEFAULT_IMAGE_WIDTH, DEFAULT_IMAGE_HEIGHT)
                  )
                }
                onAddNode={addNode}
                onAddPhoto={addPhoto}
                onAddShader={addShader}
                onAttachSource={attachSource}
                onDetachSource={detachSource}
                photos={photos}
                setIsOpen={(open) => {
                  setIsPicking(open);
                  if (!open) {
                    // Cleared on close so the next opening starts on the first tab.
                    setPickAt(undefined);
                  }
                }}
                sources={sources}
              />
            ) : null}
          </AnimatePresence>

          {editorNode}
          <SvgEditorHost items={items} />

          {elementDraft ? (
            <ElementModal
              description={elementDraft.description}
              images={elementDraft.images}
              onCancel={() => setElementDraft(null)}
              onSaved={() => {
                // Ends on the library the element was just added to.
                setElementDraft(null);
                setPickAt("elements");
                setIsPicking(true);
              }}
            />
          ) : null}
        </div>
      </div>
    </BoardProviders>
  );
}
