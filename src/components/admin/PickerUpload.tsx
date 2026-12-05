import { Upload } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { IMAGE_UPLOAD_TYPES, isUploadType } from "../../../config/uploads.js";
import { portfolioService } from "../../services/portfolioService";

/** Pictures uploaded from the picker are kept here, apart from the portfolio. */
const PREFIX = "library/uploads";

const isPicture = (file: File) => Boolean(file.type) && isUploadType(file.type);

/**
 * The image picker's own upload: a button beside its tabs, and the whole
 * picker as a drop target. Each picture is kept as our own file, then picked
 * as if it had been chosen from a tab.
 */
export function PickerUpload({
  children,
  onUploaded,
}: {
  children: (button: ReactNode) => ReactNode;
  onUploaded: (url: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const drop = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(0);
  const [over, setOver] = useState(false);

  const take = async (files: File[]) => {
    const pictures = files.filter(isPicture);
    if (pictures.length < files.length) {
      toast.error("Only pictures can be uploaded here.");
    }
    setBusy((n) => n + pictures.length);
    await Promise.all(
      pictures.map(async (file) => {
        try {
          const { url } = await portfolioService.uploadImageFile(
            file,
            undefined,
            PREFIX
          );
          onUploaded(url);
        } catch (e) {
          toast.error(
            e instanceof Error ? e.message : `Couldn't upload ${file.name}`
          );
        } finally {
          setBusy((n) => n - 1);
        }
      })
    );
  };
  // The drop listener is attached once; it reads the latest `take` from here.
  const takeRef = useRef(take);
  takeRef.current = take;

  const button = (
    <>
      <button
        aria-busy={busy > 0}
        className="brand-images__upload"
        onClick={() => input.current?.click()}
        type="button"
      >
        <Upload aria-hidden size={13} />
        {busy > 0 ? `Uploading ${busy}…` : "Upload"}
      </button>
      <input
        accept={IMAGE_UPLOAD_TYPES.join(",")}
        aria-label="Upload pictures"
        hidden
        multiple
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = "";
          void take(files);
        }}
        ref={input}
        type="file"
      />
    </>
  );

  // A drop target, not a control: the Upload button is the keyboard way in,
  // so the drag listeners go on the element directly rather than as props.
  useEffect(() => {
    const el = drop.current;
    if (!el) {
      return;
    }
    const onDragLeave = (e: DragEvent) => {
      if (!el.contains(e.relatedTarget as Node)) {
        setOver(false);
      }
    };
    const onDragOver = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes("Files")) {
        e.preventDefault();
        setOver(true);
      }
    };
    const onDrop = (e: DragEvent) => {
      const files = e.dataTransfer?.files;
      if (files && files.length > 0) {
        e.preventDefault();
        setOver(false);
        void takeRef.current([...files]);
      }
    };
    el.addEventListener("dragleave", onDragLeave);
    el.addEventListener("dragover", onDragOver);
    el.addEventListener("drop", onDrop);
    return () => {
      el.removeEventListener("dragleave", onDragLeave);
      el.removeEventListener("dragover", onDragOver);
      el.removeEventListener("drop", onDrop);
    };
  }, []);

  return (
    <div
      className={
        over
          ? "brand-images__drop brand-images__drop--over"
          : "brand-images__drop"
      }
      ref={drop}
    >
      {children(button)}
    </div>
  );
}
