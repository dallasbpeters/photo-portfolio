import type React from "react";
import { toast } from "sonner";
import type { Box } from "../../../boards/BoardCanvas";
import {
  type DrawingConfig,
  isFreehand,
} from "../../../boards/drawing/drawing";
import {
  type MaskConfig,
  type MaskStroke,
  maskOf,
} from "../../../boards/drawing/mask";
import {
  type CopyTarget,
  copyOfFrames,
  landingOn,
} from "../../../boards/io/copyToBoard";
import { buildDataset, startTraining } from "../../../boards/io/dataset";
import { isVideoUrl } from "../../../boards/io/isVideo";
import { newItemId } from "../../../boards/io/newItemId";
import { pickImages } from "../../../boards/itemImages";
import { waitForResultWrites } from "../../../boards/run/resultWrites";
import { runStore } from "../../../boards/run/runStore";
import {
  DEFAULT_IMAGE_HEIGHT,
  DEFAULT_IMAGE_WIDTH,
} from "../../../config/canvas";
import { withoutResultVersion } from "../../../config/resultVersions";
import { frameRefsApi } from "../../../services/frameRefsApi";
import { boardsApi } from "../../../services/portfolioService";
import type { BoardItem, BoardWire } from "../../../types";
import { useConfirm } from "../ConfirmProvider";
import { clipItem } from "./clipItem";
import { BLANK_ITEM } from "./placement";

/**
 * Editing what is already on the board.
 *
 * Masks, drawings, dropped pictures, copying a frame elsewhere, and removing a
 * version. Lifted out of BoardEditor.tsx, which had no room left to grow.
 *
 * Two of these carry a rule that is easy to lose. A mask edit always drops
 * `maskUrl`: that is the *rendered* mask, and a stale bitmap sent with freshly
 * painted strokes repaints the wrong part of the picture — the worst failure
 * available here, because it still returns a plausible image. And removing a
 * version goes through its own endpoint, because `result` is not the canvas's
 * to write (see api/boards/[id]/version.ts).
 */

/** A size a drag asked for, if it is a sensible one; else the fallback. */
const droppedSide = (asked: number | undefined, fallback: number): number =>
  typeof asked === "number" && Number.isFinite(asked) && asked >= 8
    ? Math.min(Math.round(asked), 4000)
    : fallback;

export interface BoardItemEditDeps {
  boardId: string;
  change: (next: BoardItem[]) => void;
  items: BoardItem[];
  navigate: (to: string) => void;
  setDrawTool: (tool: null) => void;
  setIsDirty: (dirty: boolean) => void;
  setItems: React.Dispatch<React.SetStateAction<BoardItem[]>>;
  wires: BoardWire[];
}

const itemsWord = (n: number) => `${n} item${n === 1 ? "" : "s"}`;

/**
 * The frames' copies added to another board, or a new one named. A save
 * replaces a whole board, so an existing one is read first and written back
 * with the copies added, its own wires included.
 */
const sendToBoard = async (
  frames: BoardItem[],
  to: CopyTarget,
  items: BoardItem[],
  wires: BoardWire[]
) => {
  const board = to.id
    ? await boardsApi.get(to.id)
    : await boardsApi.create(to.title);
  const theirs = to.id ? (board.items ?? []) : [];
  const copy = copyOfFrames(frames, items, wires, landingOn(theirs));
  await boardsApi.update(board.id, {
    items: [...theirs, ...copy.items],
    wires: [...(to.id ? (board.wires ?? []) : []), ...copy.wires],
  });
  return { board, copy };
};

export const useBoardItemEdits = (deps: BoardItemEditDeps) => {
  const { prompt } = useConfirm();
  const {
    boardId,
    change,
    items,
    navigate,
    setDrawTool,
    setIsDirty,
    setItems,
    wires,
  } = deps;

  /**
   * A stroke painted onto a picture with the mask brush.
   *
   * Appended to that item's config rather than kept anywhere of its own, so it
   * is saved, undone and copied by the machinery that already handles every
   * other setting. `maskUrl` is dropped on every edit: it is the *rendered*
   * mask, and a stale bitmap sent with freshly painted strokes would repaint
   * the wrong part of the picture — the worst kind of failure here, because it
   * still returns a plausible image.
   */
  const addMaskStroke = (itemId: string, stroke: MaskStroke) => {
    change(
      items.map((item) => {
        if (item.id !== itemId) {
          return item;
        }
        const config = item.config ?? {};
        const existing = maskOf(config);
        return {
          ...item,
          config: {
            ...config,
            mask: {
              invert: existing?.invert ?? false,
              strokes: [...(existing?.strokes ?? []), stroke],
            },
            maskUrl: null,
          },
        };
      })
    );
  };

  /** Replaces a picture's mask wholesale — cleared, or inverted. */
  const changeMask = (itemId: string, next: MaskConfig | null) => {
    change(
      items.map((item) =>
        item.id === itemId
          ? {
              ...item,
              config: { ...(item.config ?? {}), mask: next, maskUrl: null },
            }
          : item
      )
    );
  };

  /**
   * Frames, and everything sitting on them, copied to another board: one
   * that exists (added to the right of what's on it) or a new one.
   *
   * A save replaces a whole board, so an existing one is read first and
   * written back with the copies added, its own wires included. A new board
   * takes two calls (it's created empty); if the second fails the board still
   * exists, empty.
   *
   * A copy leaves this board alone. A move (`to.move`, chosen on purpose in
   * the panel) then points the kits and client designs at the copies, and
   * only once that worked takes the originals off this board: a move that
   * half failed leaves a copy, never a frame that is nowhere.
   */
  const copyFrameToBoard = async (frames: BoardItem[], to: CopyTarget) => {
    const verb = to.move ? "Moving" : "Copying";
    const toastId = toast.loading(`${verb} to "${to.title}"…`);
    try {
      const { board, copy } = await sendToBoard(frames, to, items, wires);
      if (to.move) {
        await frameRefsApi.moved(
          boardId,
          board.id,
          Object.fromEntries(copy.ids)
        );
        change(items.filter((item) => !copy.ids.has(item.id)));
      }
      toast.dismiss(toastId);
      toast.success(
        `${to.move ? "Moved" : "Copied"} ${itemsWord(copy.items.length)} to "${board.title}"`,
        {
          action: {
            label: "Open",
            onClick: () => navigate(`/admin/boards/${board.id}`),
          },
        }
      );
    } catch (err) {
      toast.dismiss(toastId);
      toast.error(
        `${err instanceof Error ? err.message : "Could not send it to that board"}. Nothing was taken off this board.`
      );
    }
  };

  /**
   * Trains a style on a frame's pictures, end to end.
   *
   * The whole round trip that used to be done by hand: pack the frame into an
   * archive, hand it to fal's trainer, and — once it finishes — store the
   * weights and add the model. Nothing to paste anywhere.
   *
   * Two calls, because the archive is worth having on its own. It is what
   * makes a training reproducible, and what somebody pastes into fal by hand
   * if they would rather drive the trainer there.
   *
   * Returns as soon as fal accepts the job. Training takes about twenty
   * minutes, which nothing here waits for: the model appears in the Models
   * panel straight away, switched off and marked as training, and becomes
   * usable when the weights land. The panel is what collects it.
   */
  const trainOnFrame = async (itemId: string) => {
    const name = await prompt({
      confirmLabel: "Train",
      description:
        "Trains a style on the pictures in this frame. Usually a few minutes, billed as fal usage. The style appears in Models when it is ready.",
      placeholder: "Cruise shirts",
      title: "Name this style",
    });
    const label = name?.trim();
    if (!label) {
      return;
    }

    const toastId = toast.loading("Packing the training set\u2026");
    try {
      const { count, images_data_url, skipped } = await buildDataset(
        boardId,
        itemId
      );
      toast.loading(
        `${count} image${count === 1 ? "" : "s"} packed. Starting the training\u2026`,
        { id: toastId }
      );
      const model = await startTraining(images_data_url, label);
      toast.dismiss(toastId);
      toast.success(
        `Training "${label}" on ${count} image${count === 1 ? "" : "s"}${skipped > 0 ? ` (${skipped} could not be read)` : ""}. It will appear in Models when it is ready.`,
        {
          action: {
            label: "Models",
            onClick: () => navigate("/admin/models"),
          },
          duration: 20_000,
        }
      );
      return model;
    } catch (err) {
      toast.dismiss(toastId);
      toast.error(
        err instanceof Error ? err.message : "Could not start the training"
      );
    }
  };

  /**
   * A result dragged off a node and dropped on the canvas.
   *
   * Nothing is uploaded and nothing is copied: the picture already lives in our
   * blob storage, so this pins the URL where it landed. The node keeps its own
   * copy in its history — pulling one out is taking a print, not moving the
   * original.
   *
   * A drag can say how big the picture should land (a brand kit icon is a
   * small square); otherwise it takes the usual image size.
   */
  const dropImage = (
    image: { height?: number; url: string; width?: number },
    point: { x: number; y: number }
  ) => {
    // A clip pulled off a Video node lands as a Clip, so it can be wired on as
    // a clip. As a pinned reference its only port would say "image".
    if (isVideoUrl(image.url)) {
      change([
        ...items,
        clipItem({
          name: null,
          point,
          size: null,
          url: image.url,
          z: items.length + 1,
        }),
      ]);
      return;
    }
    const width = droppedSide(image.width, DEFAULT_IMAGE_WIDTH);
    const height = droppedSide(image.height, DEFAULT_IMAGE_HEIGHT);
    change([
      ...items,
      {
        ...BLANK_ITEM,
        height,
        id: newItemId(),
        imageUrl: image.url,
        kind: "reference",
        thumbUrl: image.url,
        width,
        x: Math.round(point.x - width / 2),
        y: Math.round(point.y - height / 2),
        z: items.length + 1,
      },
    ]);
  };

  /**
   * A finished mark becomes an item.
   *
   * The tool stays selected afterwards: drawing one shape almost always means
   * drawing several, and dropping back to the pointer after every stroke would
   * make the toolbar the thing you interact with most.
   */
  const addDrawing = (config: DrawingConfig, box: Box) => {
    // A shape is usually placed once, so the pointer comes back afterwards and
    // the new shape can be moved straight away. Pen and brush stay chosen,
    // because sketching is many strokes in a row.
    if (!isFreehand(config.tool)) {
      setDrawTool(null);
    }
    change([
      ...items,
      {
        ...BLANK_ITEM,
        config: config as unknown as Record<string, unknown>,
        height: Math.round(box.height),
        id: newItemId(),
        kind: "drawing",
        width: Math.round(box.width),
        x: Math.round(box.x),
        y: Math.round(box.y),
        z: items.length + 1,
      },
    ]);
  };

  /**
   * Deletes one version of a node's output, for good.
   *
   * Through its own endpoint because `result` is not written by the board save
   * — see api/boards/[id]/version.ts. The selection lives in `config`, which
   * the canvas does own, so it is clamped here rather than there.
   */
  const removeVersion = async (itemId: string, index: number) => {
    const url = pickImages(
      items.find((item) => item.id === itemId)?.result ?? null
    )[index]?.url;
    if (!url) {
      return;
    }
    try {
      await waitForResultWrites(boardId, itemId);
      await boardsApi.deleteVersion(boardId, itemId, index, url);
      runStore.forgetVersion(boardId, itemId, url);
      setItems((current) =>
        current.map((item) => {
          if (item.id !== itemId) {
            return item;
          }
          const selected = Number(item.config?.selectedVersion ?? 0);
          const removedIndex = pickImages(item.result).findIndex(
            (image) => image.url === url
          );
          if (removedIndex < 0) {
            return item;
          }
          const result = withoutResultVersion(item.result, url);
          return {
            ...item,
            config: {
              ...item.config,
              // A version below the one removed keeps its place; the one
              // removed and anything after it shifts down.
              selectedVersion: Math.max(
                0,
                Math.min(
                  selected > removedIndex ? selected - 1 : selected,
                  (result?.history?.length ?? 1) - 1
                )
              ),
            },
            result,
          };
        })
      );
      setIsDirty(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not remove that");
    }
  };

  return {
    addDrawing,
    addMaskStroke,
    changeMask,
    copyFrameToBoard,
    dropImage,
    removeVersion,
    trainOnFrame,
  };
};
