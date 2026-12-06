import type { Editor } from "@tiptap/react";
import { useEffect } from "react";
import { toast } from "sonner";
import { frameKeyOf } from "../boards/io/frameRenderKey";
import { boardsApi } from "../services/portfolioService";
import { drawFrameImage } from "./frameImage";

/**
 * Canvas frames in a page follow their board.
 *
 * A frame goes into a page as a picture (FramePicker), marked with its board,
 * its frame and the frame's fingerprint when drawn. When the editor opens,
 * each time its window comes back into view, and every few seconds while it
 * is in view, every marked picture is checked against its board. A frame
 * that changed is drawn again and its picture swapped. The open board saves
 * the page itself (usePageFrameSync.ts); this keeps the open editor in step,
 * so a Save here does not put the old picture back.
 */

/** How often an open editor looks at its frames' boards while in view. */
const POLL_MS = 10_000;

interface FramePicture {
  boardId: string;
  frameId: string;
  key: string;
  pos: number;
}

/** Every canvas frame picture in the page, and where it is. */
const framePictures = (editor: Editor): FramePicture[] => {
  const found: FramePicture[] = [];
  editor.state.doc.descendants((node, pos) => {
    const { frameBoard, frameId, frameKey } = node.attrs;
    if (node.type.name === "image" && frameBoard && frameId) {
      found.push({
        boardId: String(frameBoard),
        frameId: String(frameId),
        key: String(frameKey ?? ""),
        pos,
      });
    }
  });
  return found;
};

/** Draws again the frames whose board changed. Answers how many it swapped. */
const refreshFrames = async (editor: Editor): Promise<number> => {
  const pictures = framePictures(editor);
  const boardIds = [...new Set(pictures.map((p) => p.boardId))];
  const boards = await Promise.all(
    boardIds.map((id) => boardsApi.get(id).catch(() => null))
  );
  let swapped = 0;
  for (const picture of pictures) {
    const board = boards[boardIds.indexOf(picture.boardId)];
    const items = board?.items ?? [];
    const frame = items.find((item) => item.id === picture.frameId);
    if (!(board && frame) || frameKeyOf(frame, items) === picture.key) {
      continue;
    }
    // biome-ignore lint/performance/noAwaitInLoops: draw one full-size frame at a time
    const attrs = await drawFrameImage(
      picture.boardId,
      frame,
      items,
      board.wires ?? []
    );
    if (editor.isDestroyed) {
      return swapped;
    }
    // Found again: the page may have changed while the frame was drawn.
    const now = framePictures(editor).find(
      (p) => p.boardId === picture.boardId && p.frameId === picture.frameId
    );
    if (now) {
      const node = editor.state.doc.nodeAt(now.pos);
      editor.view.dispatch(
        editor.state.tr.setNodeMarkup(now.pos, undefined, {
          ...node?.attrs,
          ...attrs,
          alt: node?.attrs.alt || attrs.alt,
        })
      );
      swapped += 1;
    }
  }
  return swapped;
};

export const useFrameFollow = (editor: Editor | null) => {
  useEffect(() => {
    if (!editor) {
      return;
    }
    let running = false;
    const check = async () => {
      if (running || editor.isDestroyed || document.hidden) {
        return;
      }
      running = true;
      try {
        const swapped = await refreshFrames(editor);
        if (swapped > 0) {
          toast.success(
            swapped === 1
              ? "A canvas frame changed on its board, so it was drawn again."
              : `${swapped} canvas frames changed on their boards, so they were drawn again.`
          );
        }
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Couldn't update a canvas frame"
        );
      } finally {
        running = false;
      }
    };
    const onVisible = () => {
      check().catch(() => undefined);
    };
    onVisible();
    // Side by side with the board, the editor never loses focus to it.
    const poll = window.setInterval(onVisible, POLL_MS);
    window.addEventListener("focus", onVisible);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(poll);
      window.removeEventListener("focus", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [editor]);
};
