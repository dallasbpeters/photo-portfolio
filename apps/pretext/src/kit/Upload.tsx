import type * as React from "react";
import { useEffect, useRef, useState } from "react";
import "./Upload.css";
import { HugeiconsIcon } from "@hugeicons/react";
import { Upload01Icon } from "@hugeicons-pro/core-stroke-sharp";

export const UPLOAD_VARIANTS = ["files"] as const;

export type UploadVariant = (typeof UPLOAD_VARIANTS)[number];

export interface UploadProps {
  /** Same syntax as the file input's accept attribute. Dropped files are filtered by it too. */
  accept?: string;
  /** The dropzone's visible text. */
  children?: React.ReactNode;
  className?: string;
  disabled?: boolean;
  /** Secondary line under the label, such as allowed types and size. */
  hint?: React.ReactNode;
  /** Accessible name for the file input. */
  label?: string;
  multiple?: boolean;
  name?: string;
  onFilesSelected?: (files: File[]) => void;
  /** Lists the chosen file names inside the dropzone. */
  showFileNames?: boolean;
  variant?: UploadVariant;
}

function matchesAccept(file: File, accept: string | undefined) {
  if (!accept) {
    return true;
  }
  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();
  return accept
    .split(",")
    .map((token) => token.trim().toLowerCase())
    .filter(Boolean)
    .some((token) => {
      if (token.startsWith(".")) {
        return name.endsWith(token);
      }
      if (token.endsWith("/*")) {
        return type.startsWith(token.slice(0, -1));
      }
      return type === token;
    });
}

/** Upload dropzone, from the brand kit ("upload · Upload Files"). Click, Enter/Space or drag and drop. */
export function Upload({
  accept,
  children = "Upload Files",
  className,
  disabled = false,
  hint,
  label = "Choose file",
  multiple = false,
  name,
  onFilesSelected,
  showFileNames = true,
  variant = "files",
}: UploadProps) {
  const [selectedFiles, setSelectedFiles] = useState<
    { key: string; name: string }[]
  >([]);
  const [dragging, setDragging] = useState(false);

  const selectFiles = (files: File[]) => {
    const accepted = files.filter((file) => matchesAccept(file, accept));
    const selected = multiple ? accepted : accepted.slice(0, 1);
    if (selected.length === 0) {
      return;
    }
    setSelectedFiles(
      selected.map((file) => ({
        key: `${file.name}-${file.size}-${file.lastModified}`,
        name: file.name,
      }))
    );
    onFilesSelected?.(selected);
  };

  // Drag and drop is wired natively: it only adds a pointer shortcut to the
  // file input, which stays the keyboard and assistive-technology path.
  const labelRef = useRef<HTMLLabelElement>(null);
  const dropState = useRef({ disabled, selectFiles });
  dropState.current = { disabled, selectFiles };

  useEffect(() => {
    const zone = labelRef.current;
    if (!zone) {
      return;
    }

    const handleDragOver = (event: DragEvent) => {
      const transfer = event.dataTransfer;
      if (dropState.current.disabled || !transfer?.types.includes("Files")) {
        return;
      }
      event.preventDefault();
      transfer.dropEffect = "copy";
      setDragging(true);
    };

    const handleDragLeave = (event: DragEvent) => {
      const next = event.relatedTarget;
      if (next instanceof Node && zone.contains(next)) {
        return;
      }
      setDragging(false);
    };

    const handleDrop = (event: DragEvent) => {
      event.preventDefault();
      setDragging(false);
      if (dropState.current.disabled) {
        return;
      }
      dropState.current.selectFiles(
        Array.from(event.dataTransfer?.files ?? [])
      );
    };

    zone.addEventListener("dragover", handleDragOver);
    zone.addEventListener("dragleave", handleDragLeave);
    zone.addEventListener("drop", handleDrop);
    return () => {
      zone.removeEventListener("dragover", handleDragOver);
      zone.removeEventListener("dragleave", handleDragLeave);
      zone.removeEventListener("drop", handleDrop);
    };
  }, []);

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    selectFiles(Array.from(event.currentTarget.files ?? []));
    event.currentTarget.value = "";
  };

  return (
    <label
      className={[
        "upload",
        `upload--${variant}`,
        disabled ? "upload--disabled" : null,
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      data-dragging={dragging || undefined}
      ref={labelRef}
    >
      <HugeiconsIcon icon={Upload01Icon} />
      <input
        accept={accept}
        aria-label={label}
        className="upload__input"
        disabled={disabled}
        multiple={multiple}
        name={name}
        onChange={handleChange}
        type="file"
      />
      <span className="upload__label">{children}</span>
      {hint ? <span className="upload__hint">{hint}</span> : null}
      {showFileNames ? (
        <ul aria-live="polite" className="upload__files">
          {selectedFiles.map((file) => (
            <li className="upload__file" key={file.key}>
              {file.name}
            </li>
          ))}
        </ul>
      ) : null}
    </label>
  );
}
