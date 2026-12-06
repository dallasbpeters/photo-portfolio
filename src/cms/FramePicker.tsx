import type { Editor } from "@tiptap/react";
import { useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import { Button } from "../components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "../components/ui/dialog";
import { OptionSelect } from "../components/ui/option-select";
import { boardsApi } from "../services/portfolioService";
import { drawFrameImage } from "./frameImage";

/**
 * A board's frame, put in a page as a picture: a board, then one of its
 * frames. It is drawn as the board shows it and kept as our own file
 * (frameImage.ts), and it follows the frame when the board changes.
 */
export function FramePicker({
  editor,
  onClose,
}: {
  editor: Editor;
  onClose: () => void;
}) {
  const [boardId, setBoardId] = useState("");
  const [frameId, setFrameId] = useState("");
  const [busy, setBusy] = useState(false);
  const { data: boards } = useSWR("cms-frame-boards", () => boardsApi.list());
  const { data: board } = useSWR(
    boardId ? ["cms-frame-board", boardId] : null,
    () => boardsApi.get(boardId)
  );
  const frames = (board?.items ?? []).filter((item) => item.kind === "frame");

  const insert = async () => {
    const frame = frames.find((f) => f.id === frameId);
    if (!(board && frame)) {
      return;
    }
    setBusy(true);
    const toastId = toast.loading("Drawing the frame…");
    try {
      const attrs = await drawFrameImage(
        boardId,
        frame,
        board.items ?? [],
        board.wires ?? []
      );
      // Inserted with its marks, so the editor can draw it again when the
      // frame changes on the board (useFrameFollow.ts).
      editor.chain().focus().insertContent({ attrs, type: "image" }).run();
      toast.success("Frame added", { id: toastId });
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't add the frame", {
        id: toastId,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog onOpenChange={(open) => (open ? undefined : onClose())} open>
      <DialogContent size="md">
        <DialogTitle>Insert a canvas frame</DialogTitle>
        <OptionSelect
          aria-label="Board"
          onValueChange={(id) => {
            setBoardId(id);
            setFrameId("");
          }}
          options={(boards ?? []).map((b) => ({ label: b.title, value: b.id }))}
          placeholder={boards ? "Choose a board" : "Loading boards…"}
          value={boardId}
        />
        {boardId ? (
          <OptionSelect
            aria-label="Frame"
            onValueChange={setFrameId}
            options={frames.map((f) => ({
              label: f.body || "Untitled frame",
              value: f.id,
            }))}
            placeholder={board ? "Choose a frame" : "Loading frames…"}
            value={frameId}
          />
        ) : null}
        <div className="flex justify-end gap-2">
          <Button onClick={onClose} size="sm" type="button" variant="ghost">
            Cancel
          </Button>
          <Button
            disabled={busy || !frameId}
            onClick={() => void insert()}
            size="sm"
            type="button"
          >
            {busy ? "Adding…" : "Insert"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
