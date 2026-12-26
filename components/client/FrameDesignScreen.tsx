import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { FixedBrand } from "../../boards/brand/ActiveBrand";
import { rememberComponents } from "../../boards/components/store";
import { CreativeEditor } from "../../boards/creative/CreativeEditor";
import { markDesigned } from "../../boards/geometry/frameLock";
import { cardSideOf, deckFrames } from "../../boards/present/deckSlides";
import { SvgEditorHost } from "../../boards/svgEditor/SvgEditorHost";
import { holdLayers } from "../../config/frameMembership";
import type { BrandKit } from "../../services/brandKitService";
import { boardsApi } from "../../services/portfolioService";
import type { Board, BoardItem } from "../../types";
import { Button } from "../ui/button";
import { ButtonGroup } from "../ui/button-group";
import "../../boards/components/ComponentEditorHost.css";
import "./FrameDesignScreen.css";

/**
 * A deliverable's design, edited where it is listed: the canvas's frame
 * editor over the page, on the frame the deliverable is, with no trip to
 * the canvas. Changes save back to that frame as they are made (a second
 * after the last one) and once more on close, so the canvas, the tile and
 * the Mac sync all see the same design.
 *
 * The frame still lives on its board for now (docs/plans/deliverables-own-
 * storage.md moves it to a record of its own); the board is saved whole,
 * checked against the version opened, so a change made on the canvas
 * meanwhile is not overwritten.
 */

const SAVE_AFTER_MS = 1000;

/**
 * The frame to open: the one asked for, else the first the design's tile
 * shows (deckFrames: reading order, a card's front first). Not the first
 * frame stored on the board: a design with no frame of its own sits on a
 * board of many, and that one can be another design altogether.
 */
export const frameToOpen = (
  items: BoardItem[],
  frameId: string | null | undefined
): string | null =>
  (frameId && items.some((i) => i.id === frameId && i.kind === "frame")
    ? frameId
    : (deckFrames(items)[0] ?? items.find((i) => i.kind === "frame"))?.id) ??
  null;

/**
 * A business card's two sides, front first, when the frame opened is one
 * of them (deckFrames marks them on the canvas); else none, and the
 * editor shows no switch.
 */
export const cardSidesOf = (
  items: BoardItem[],
  open: string | null
): BoardItem[] => {
  const sides = deckFrames(items);
  return sides.length === 2 &&
    sides.some((side) => cardSideOf(side) !== null) &&
    sides.some((side) => side.id === open)
    ? sides
    : [];
};

function CardSideSwitch({
  current,
  onPick,
  sides,
}: {
  current: string;
  onPick: (frameId: string) => void;
  sides: BoardItem[];
}) {
  if (sides.length !== 2) {
    return null;
  }
  return (
    <ButtonGroup aria-label="Card side">
      {sides.map((side, i) => (
        <Button
          aria-pressed={side.id === current}
          key={side.id}
          onClick={() => onPick(side.id)}
          size="sm"
          variant={side.id === current ? "selected" : "outline"}
        >
          {i === 0 ? "Front" : "Back"}
        </Button>
      ))}
    </ButtonGroup>
  );
}

interface FrameDesignScreenProps {
  boardId: string;
  frameId?: string | null;
  /** The brand the design is for: its colors, type and logos in the editor. */
  kit: BrandKit;
  onClose: () => void;
  /** After a save lands: thumbnails and lists read the new design. */
  onSaved?: () => void;
}

function Screen({
  boardId,
  frameId,
  kit,
  onClose,
  onSaved,
}: FrameDesignScreenProps) {
  const [board, setBoard] = useState<Board | null>(null);
  const [items, setItems] = useState<BoardItem[]>([]);
  const [failed, setFailed] = useState<string | null>(null);
  // The side picked with the card switch; none: the frame asked for.
  const [picked, setPicked] = useState<string | null>(null);
  const base = useRef<string | null>(null);
  const pending = useRef<BoardItem[] | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saving = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    let live = true;
    boardsApi.get(boardId).then(
      (loaded) => {
        if (!live) {
          return;
        }
        rememberComponents(loaded.components ?? []);
        base.current = loaded.updatedAt;
        setBoard(loaded);
        setItems(loaded.items ?? []);
      },
      (e: Error) => live && setFailed(e.message)
    );
    return () => {
      live = false;
    };
  }, [boardId]);

  const save = useCallback(() => {
    const next = pending.current;
    if (!(next && board)) {
      return saving.current;
    }
    pending.current = null;
    saving.current = saving.current.then(async () => {
      try {
        const saved = await boardsApi.update(boardId, {
          baseUpdatedAt: base.current,
          items: next,
          wires: board.wires ?? [],
        });
        base.current = saved.updatedAt;
        onSaved?.();
      } catch (e) {
        toast.error(
          e instanceof Error ? e.message : "Couldn't save the design"
        );
      }
    });
    return saving.current;
  }, [board, boardId, onSaved]);

  const close = useCallback(async () => {
    if (timer.current) {
      clearTimeout(timer.current);
    }
    await save();
    onClose();
  }, [onClose, save]);

  // A board that can't be read closes the screen with the reason.
  useEffect(() => {
    if (failed) {
      toast.error(failed);
      onClose();
    }
  }, [failed, onClose]);

  const open = frameToOpen(items, picked ?? frameId);
  const sides = cardSidesOf(items, open);
  if (failed) {
    return null;
  }
  if (!(board && open)) {
    return (
      <div className="frame-design-screen__loading" role="status">
        Opening the design…
      </div>
    );
  }
  return (
    <FixedBrand kit={kit}>
      <div className="component-screen" data-surface="board">
        <CreativeEditor
          frameId={open}
          items={items}
          key={open}
          onChange={(next) => {
            // Any change makes it a designed frame, its layers held in it,
            // the same as on the canvas (useFrameDesign.tsx).
            const held = holdLayers(items, markDesigned(next, open), open);
            setItems(held);
            pending.current = held;
            if (timer.current) {
              clearTimeout(timer.current);
            }
            timer.current = setTimeout(() => void save(), SAVE_AFTER_MS);
          }}
          onClose={() => void close()}
          ownsItems
          sides={
            <CardSideSwitch current={open} onPick={setPicked} sides={sides} />
          }
        />
      </div>
      {/* The SVG editor opens over this screen, as it does over the canvas;
          the saved drawing lands on the layer through onChange above. */}
      <SvgEditorHost items={items} />
    </FixedBrand>
  );
}

/** Over everything, as the component editor is. */
export function FrameDesignScreen(props: FrameDesignScreenProps) {
  return createPortal(<Screen {...props} />, document.body);
}
