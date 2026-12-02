import { Boxes } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import type { BoardItem, BoardWire } from "../../types";
import {
  canMakeComponent,
  openerOf,
  useMakeBoardComponent,
} from "../components/BoardComponentMaker";
import { useFrameActions } from "../FrameOpenContext";
import { useAnchoredPanel } from "../hooks/useAnchoredPanel";
import { scaleResetOf } from "../io/adFrames";
import { type Collectable, collectableUrls } from "../io/collectFrames";
import {
  type CopyTarget,
  frameBoardTitle,
  frameSummary,
} from "../io/copyToBoard";
import type { Tool } from "../tools/types";
import {
  AdSizesPanel,
  AdSizesRow,
  DesignRow,
  DuplicateFrameRow,
  type FitMode,
  ResetScaleRow,
} from "./AdSizesPanel";
import { type CollectTarget, ToolsPanel } from "./CanvasMenuPanels";
import { CollectionPanel } from "./CollectionPanel";
import { CopyFramesPanel } from "./CopyFramesPanel";
import { MenuRows } from "./MenuRows";
import { PrintSizePanel, PrintSizeRow } from "./PrintSizePanel";
import { RecipeNamePanel } from "./RecipeNamePanel";
import { SendToBoardPanel } from "./SendToBoardPanel";
import "../boardChrome.css";
import "./CanvasMenu.css";

/**
 * What the canvas offers on a right-click.
 *
 * One menu rather than one per target, because the targets overlap: a board
 * usually has a frame spread under most of the work, so a menu that asked
 * "is there a frame here?" first could never reach the selection actions — the
 * frame always won, and grouping was unreachable on exactly the boards where
 * it was wanted.
 *
 * So both are offered together and the reader picks. Grouping comes first: it
 * acts on what you deliberately selected, while the frame is merely what
 * happens to be underneath.
 *
 * Positioned in screen pixels like PortMenu — it is chrome, so the zoom must
 * not change its size or where it sits.
 */

export interface CanvasMenuTarget {
  /** The frame under the pointer, if any. */
  frame: BoardItem | null;
  point: { x: number; y: number };
  /** What was selected when the menu opened. */
  selection: BoardItem[];
}

interface CanvasMenuProps {
  items: BoardItem[];
  menu: CanvasMenuTarget | null;
  /** Opens a node's SVG in Affinity, and syncs its edits back. */
  onAddEffects?: (itemId: string) => void;
  /** Lays the frame's contents out in a grid, keeping their order. */
  onArrange: (itemId: string) => void;
  /** Brings one item to the very front of the stack. */
  onBringToFront: (itemId: string) => void;
  onCopyFrame: (frames: BoardItem[], to: CopyTarget) => void;
  onDismiss: () => void;
  /** Downloads everything the frame holds, as one archive. */
  onExport: (itemId: string) => void;
  onGroup: (items: BoardItem[]) => void;
  /** Wires a Generate node set to a mockup model to one item's picture. */
  onMockup?: (itemId: string) => void;
  onOpenInAffinity?: (itemId: string) => void;
  /** Places a proof sheet for a Brand node's mark on this board. */
  onProofMark?: (itemId: string) => void;
  /**
   * Runs a registry tool on the one selected item.
   *
   * Handed up rather than run here: the menu is dismissed the moment a tool is
   * picked, and a run that lived in this component would be aborted by its own
   * unmount. Omit it and the Tools row is absent.
   */
  onRunTool?: (item: BoardItem, tool: Tool) => void;
  /** Keeps the selection's pictures in the element library. */
  onSaveElement: (items: BoardItem[]) => void;
  /** Absent on a board that cannot save one — a visitor, or a read-only view. */
  onSaveRecipe?: (items: BoardItem[], name: string) => void;
  /** Sends one item to the very back of the stack, above the frames. */
  onSendToBack: (itemId: string) => void;
  /** Sends one item's picture into a Canva design. */
  onSendToCanva?: (item: BoardItem) => void;
  /** Puts the selection into an auto-layout stack. */
  onStack?: (items: BoardItem[]) => void;
  /** Runs the Recraft vectorizer on a placed image, via a fresh node. */
  onVectorize?: (itemId: string) => void;
  wires: BoardWire[];
}

export function CanvasMenu({
  items,
  menu,
  onArrange,
  onBringToFront,
  onCopyFrame,
  onDismiss,
  onExport,
  onAddEffects,
  onGroup,
  onOpenInAffinity,
  onProofMark,
  onRunTool,
  onSaveElement,
  onSaveRecipe,
  onSendToCanva,
  onSendToBack,
  onMockup,
  onStack,
  onVectorize,
  wires,
}: CanvasMenuProps) {
  const { ref, style } = useAnchoredPanel(menu?.point ?? { x: 0, y: 0 });
  /**
   * Null until "Copy to another board" is chosen; then the frames being
   * copied.
   *
   * Tagged with the menu it belongs to rather than reset by an effect: opening
   * a second frame's menu makes the stored name stale, and comparing is both
   * cheaper than an effect and impossible to forget. The frame rides along so
   * the panel has one without asking the menu again.
   */
  /**
   * Null until "Save to a collection" or "Send to a board" is chosen; then
   * what is going, and where.
   */
  const [collecting, setCollecting] = useState<{
    for: CanvasMenuTarget;
    into: CollectTarget;
    urls: string[];
  } | null>(null);

  /** Designed frames are drawn and uploaded first, so they go as one picture. */
  const collect = async (
    at: CanvasMenuTarget,
    list: Collectable[],
    into: CollectTarget
  ) => {
    const drawing = list.some((entry) => "frame" in entry);
    const id = drawing ? toast.loading("Drawing the design…") : undefined;
    try {
      const urls = await collectableUrls(list, items);
      toast.dismiss(id);
      setCollecting({ for: at, into, urls });
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Couldn't draw the design",
        { id }
      );
    }
  };

  const [naming, setNaming] = useState<{
    for: CanvasMenuTarget;
    frames: BoardItem[];
  } | null>(null);

  /** Null until "Save as recipe" is chosen; then the selection being named. */
  const [savingRecipe, setSavingRecipe] = useState<{
    for: CanvasMenuTarget;
    items: BoardItem[];
    name: string;
  } | null>(null);

  /**
   * Null until "Tools…" is chosen; then the item whose tools are on offer.
   * Tagged with its menu for the same reason the name is.
   */
  const [picking, setPicking] = useState<{
    for: CanvasMenuTarget;
    item: BoardItem;
  } | null>(null);

  /** Null until "Ad sizes…" or "Print size…" is chosen; then the frame. */
  const [sizing, setSizing] = useState<{
    for: CanvasMenuTarget;
    frame: BoardItem;
    print?: boolean;
  } | null>(null);
  const { designFrame, duplicateFrame, fitFrame, resetScale } =
    useFrameActions();
  const makeComponent = useMakeBoardComponent();

  if (!menu) {
    return null;
  }

  const typing = naming?.for === menu ? naming : null;
  const namingRecipe = savingRecipe?.for === menu ? savingRecipe : null;
  const collectingNow = collecting?.for === menu ? collecting : null;
  const picked = picking?.for === menu ? picking : null;
  const sizingNow = sizing?.for === menu ? sizing : null;

  const { frame, selection } = menu;
  const canGroup = selection.length > 0;
  if (!(canGroup || frame)) {
    return null;
  }

  // The picker sits on top of the rows it was opened from: picking a tool is a
  // step on the way to a run, not a way back to the rest of the menu.
  /**
   * What the menu is showing: its rows, or the one panel that replaced them.
   *
   * Chosen by name rather than by a chain of ternaries — there are three now,
   * and a fourth would nest deeper than anyone can read. Each panel sits on top
   * of the rows it was opened from: choosing is a step towards doing something,
   * not a way back to the rest of the menu.
   */
  const panel = (() => {
    if (namingRecipe) {
      return (
        <RecipeNamePanel
          name={namingRecipe.name}
          nodeCount={
            namingRecipe.items.filter((item) => item.kind === "op").length
          }
          onCancel={onDismiss}
          onConfirm={(name) => {
            onSaveRecipe?.(namingRecipe.items, name);
            // Dismissed immediately: the save outlives this menu, and leaving
            // it open over the selection hides what was just kept.
            onDismiss();
          }}
          onType={(name) => setSavingRecipe({ ...namingRecipe, name })}
        />
      );
    }
    if (typing) {
      return (
        <CopyFramesPanel
          everything={items}
          frames={typing.frames}
          onCancel={onDismiss}
          onConfirm={onCopyFrame}
          summaryOf={(of) => frameSummary(of, items, wires)}
          title={
            typing.frames.length === 1 && typing.frames[0]
              ? frameBoardTitle(typing.frames[0])
              : "Copied frames"
          }
        />
      );
    }
    if (collectingNow?.into === "board") {
      return <SendToBoardPanel onClose={onDismiss} urls={collectingNow.urls} />;
    }
    if (collectingNow) {
      return (
        <CollectionPanel
          assets={collectingNow.urls.map((url) => ({ url }))}
          onClose={onDismiss}
        />
      );
    }
    if (sizingNow && fitFrame) {
      const fit = (sizeIds: string[], mode: FitMode) => {
        fitFrame(sizingNow.frame.id, sizeIds, mode);
        onDismiss();
      };
      return sizingNow.print ? (
        <PrintSizePanel
          frame={sizingNow.frame}
          onCancel={onDismiss}
          onFit={(sizeId, mode) => fit([sizeId], mode)}
        />
      ) : (
        <AdSizesPanel
          frame={sizingNow.frame}
          onCancel={onDismiss}
          onFit={fit}
        />
      );
    }
    if (picked) {
      return (
        <ToolsPanel
          item={picked.item}
          onClose={onDismiss}
          onPick={(item, tool) => {
            onRunTool?.(item, tool);
            // Dismissed immediately: the run outlives this menu, and a menu
            // left open over the item would hide the change it is making.
            onDismiss();
          }}
        />
      );
    }
    return null;
  })();

  const rows = panel ?? (
    <>
      <MenuRows
        items={items}
        menu={menu}
        onAddEffects={onAddEffects}
        onArrange={onArrange}
        onBringToFront={onBringToFront}
        onCollect={(list, into) => void collect(menu, list, into)}
        onCopy={(frames) => setNaming({ for: menu, frames })}
        onDismiss={onDismiss}
        onExport={onExport}
        onGroup={onGroup}
        onMockup={onMockup}
        onOpenInAffinity={onOpenInAffinity}
        onProofMark={onProofMark}
        onSaveElement={onSaveElement}
        onSaveRecipe={
          onSaveRecipe
            ? (chosen) =>
                setSavingRecipe({ for: menu, items: chosen, name: "" })
            : undefined
        }
        onSendToBack={onSendToBack}
        onSendToCanva={onSendToCanva}
        onStack={onStack}
        onTools={
          onRunTool ? (item) => setPicking({ for: menu, item }) : undefined
        }
        onVectorize={onVectorize}
        wires={wires}
      />
      <ComponentRows
        make={makeComponent}
        onDismiss={onDismiss}
        selection={menu.selection}
      />
      {frame && designFrame ? (
        <DesignRow
          onOpen={() => {
            designFrame(frame.id);
            onDismiss();
          }}
        />
      ) : null}
      {frame && duplicateFrame ? (
        <DuplicateFrameRow
          onDuplicate={() => {
            duplicateFrame(frame.id);
            onDismiss();
          }}
        />
      ) : null}
      {frame && resetScale && scaleResetOf(frame) ? (
        <ResetScaleRow
          onReset={() => {
            resetScale(frame.id);
            onDismiss();
          }}
        />
      ) : null}
      {frame && fitFrame ? (
        <>
          <AdSizesRow onOpen={() => setSizing({ for: menu, frame })} />
          <PrintSizeRow
            onOpen={() => setSizing({ for: menu, frame, print: true })}
          />
        </>
      ) : null}
    </>
  );

  return (
    <>
      <button
        aria-label="Dismiss"
        className="panel-scrim"
        onClick={onDismiss}
        tabIndex={-1}
        type="button"
      />
      {/* Placed at the cursor, then kept on screen. See useAnchoredPanel. */}
      <div
        className="panel-surface panel-popover canvas-menu"
        ref={ref}
        style={style}
      >
        {rows}
      </div>
    </>
  );
}

/** Make component from the selection, or open the one copy selected. */
function ComponentRows({
  make,
  onDismiss,
  selection,
}: {
  make: ((chosen: BoardItem[]) => void) | null;
  onDismiss: () => void;
  selection: BoardItem[];
}) {
  const [only] = selection;
  const open = selection.length === 1 && only ? openerOf(only) : undefined;
  if (open) {
    return (
      <button
        className="panel-row"
        onClick={() => {
          open();
          onDismiss();
        }}
        type="button"
      >
        <Boxes aria-hidden size={14} />
        <span>Edit component</span>
      </button>
    );
  }
  if (!(make && canMakeComponent(selection))) {
    return null;
  }
  return (
    <button
      className="panel-row"
      onClick={() => {
        make(selection);
        onDismiss();
      }}
      title="Option-Command-K"
      type="button"
    >
      <Boxes aria-hidden size={14} />
      <span>Make component</span>
    </button>
  );
}
