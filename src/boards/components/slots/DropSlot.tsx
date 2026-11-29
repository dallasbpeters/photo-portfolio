import { useRef, useState } from "react";
import { toast } from "sonner";
import { type SlotBox, uploadSlotFile } from "./slotBox";

const isImage = (file: File) => file.type.startsWith("image/");

/**
 * An Image node's picture: drop one on it, paste one into it while it is
 * focused, or double-click to choose a file. The upload's address becomes the
 * slot's value, so the picture travels with the board and down its wires.
 */
export function DropSlot({
  box,
  label,
  onCommit,
}: {
  box: SlotBox;
  label: string;
  onCommit: (url: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const take = async (file: File | undefined) => {
    if (!(file && isImage(file))) {
      return;
    }
    setBusy(true);
    try {
      onCommit(await uploadSlotFile(file));
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : "Couldn't keep that picture"
      );
    } finally {
      setBusy(false);
    }
  };

  const hasFiles = (e: React.DragEvent) =>
    Array.from(e.dataTransfer.types).includes("Files");

  return (
    <>
      <button
        aria-busy={busy}
        aria-label={`Drop a picture on the ${label}, or double-click to choose one`}
        className={`node-slot node-slot--drop ${over ? "node-slot--over" : ""}`}
        onDoubleClick={(e) => {
          e.stopPropagation();
          input.current?.click();
        }}
        onDragLeave={() => setOver(false)}
        onDragOver={(e) => {
          if (!hasFiles(e)) {
            return;
          }
          // Ours, not the board's: the board would place a new picture.
          e.preventDefault();
          e.stopPropagation();
          setOver(true);
        }}
        onDrop={(e) => {
          if (!hasFiles(e)) {
            return;
          }
          e.preventDefault();
          e.stopPropagation();
          setOver(false);
          void take(Array.from(e.dataTransfer.files).find(isImage));
        }}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) {
            return;
          }
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            e.stopPropagation();
            input.current?.click();
          }
        }}
        onPaste={(e) => {
          const file = Array.from(e.clipboardData.files).find(isImage);
          if (file) {
            e.preventDefault();
            e.stopPropagation();
            void take(file);
          }
        }}
        style={box}
        tabIndex={0}
        title={"Drop a picture, or double-click to choose one"}
        type="button"
      >
        {busy ? <span className="node-slot__status">Keeping…</span> : null}
      </button>
      <input
        accept="image/*"
        aria-label={`Choose the ${label}`}
        className="node-slot__file"
        onChange={(e) => {
          void take(e.target.files?.[0]);
          e.target.value = "";
        }}
        ref={input}
        tabIndex={-1}
        type="file"
      />
    </>
  );
}
