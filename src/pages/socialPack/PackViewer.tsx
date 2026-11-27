import { ChevronLeft, ChevronRight, Download, X } from "lucide-react";
import { useEffect, useRef } from "react";
import type { PackFile } from "../../../config/socialPack";
import { downloadUrl } from "./PackCard";

/**
 * One size at a time, as large as the window allows: the file itself, not
 * the mock-up, so the client judges the actual picture. Arrows step through
 * the pack; Escape closes.
 */
export function PackViewer({
  files,
  index,
  onClose,
  onStep,
}: {
  files: PackFile[];
  index: number;
  onClose: () => void;
  onStep: (next: number) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const file = files[index];

  useEffect(() => {
    const el = dialog.current;
    if (el && !el.open) {
      el.showModal();
    }
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") {
        onStep((index + 1) % files.length);
      } else if (e.key === "ArrowLeft") {
        onStep((index - 1 + files.length) % files.length);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [files.length, index, onStep]);

  if (!file) {
    return null;
  }
  return (
    <dialog
      aria-label={`${file.group} ${file.label}`}
      className="pack-viewer"
      onClose={onClose}
      ref={dialog}
    >
      <header className="pack-viewer__bar">
        <p className="pack-viewer__what">
          <strong>{file.group}</strong> {file.label}
          <span className="pack-viewer__size">
            {file.w} × {file.h} px · {index + 1} of {files.length}
          </span>
        </p>
        <a
          className="pack-viewer__action pack-viewer__action--primary"
          download
          href={downloadUrl(file.url)}
        >
          <Download aria-hidden size={14} /> Download
        </a>
        <button
          aria-label="Close"
          className="pack-viewer__action"
          onClick={() => dialog.current?.close()}
          type="button"
        >
          <X aria-hidden size={16} />
        </button>
      </header>
      <div className="pack-viewer__stage">
        <button
          aria-label="Previous size"
          className="pack-viewer__step"
          onClick={() => onStep((index - 1 + files.length) % files.length)}
          type="button"
        >
          <ChevronLeft aria-hidden size={20} />
        </button>
        <img
          alt={`${file.group} ${file.label}`}
          className="pack-viewer__picture"
          height={file.h}
          src={file.url}
          width={file.w}
        />
        <button
          aria-label="Next size"
          className="pack-viewer__step"
          onClick={() => onStep((index + 1) % files.length)}
          type="button"
        >
          <ChevronRight aria-hidden size={20} />
        </button>
      </div>
    </dialog>
  );
}
