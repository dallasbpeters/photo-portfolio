import { Check, ImageUp } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { portfolioService } from "../../../services/portfolioService";
import { usePictures } from "./usePictures";

/**
 * The library's pictures to pick from, one collection at a time, and the way
 * to bring one from this computer. Shared by what picks references
 * (ReferencePicker.tsx) and what reads a style (styles/StyleWindow.tsx).
 */

/** A picture from this computer, stored so the model can be sent its address. */
export const storeFile = async (file: File): Promise<string> => {
  const { url } = await portfolioService.uploadImageFile(
    file,
    undefined,
    "boards/uploads"
  );
  return url;
};

export function UploadButton({
  disabled = false,
  onStored,
}: {
  disabled?: boolean;
  onStored: (url: string) => void;
}) {
  const [storing, setStoring] = useState(false);
  const upload = async (file: File | undefined) => {
    if (!file) {
      return;
    }
    setStoring(true);
    try {
      onStored(await storeFile(file));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't upload it");
    } finally {
      setStoring(false);
    }
  };
  return (
    <label className="studio__button cover-refs__upload">
      <ImageUp aria-hidden size={14} />
      {storing ? "Uploading…" : "Upload one"}
      <input
        accept="image/png,image/jpeg,image/webp,image/svg+xml"
        className="studio__file"
        disabled={storing || disabled}
        onChange={(e) => {
          void upload(e.target.files?.[0]);
          e.target.value = "";
        }}
        type="file"
      />
    </label>
  );
}

export function PictureShelves({
  isFull = false,
  isOn,
  onPick,
}: {
  /** No more can be picked; the ones that are can still be let go. */
  isFull?: boolean;
  isOn?: (url: string) => boolean;
  onPick: (url: string) => void;
}) {
  const { from, isLoading, pictures, setFrom, sources } = usePictures();
  const shown = pictures.map(({ url }) => url);
  return (
    <>
      <label className="cover-refs__from">
        <span>Pictures from</span>
        <select
          className="studio__input"
          onChange={(e) => setFrom(e.target.value)}
          value={from}
        >
          {sources.map((source) => (
            <option key={source.id} value={source.id}>
              {source.name}
              {source.count === undefined ? "" : ` (${source.count})`}
            </option>
          ))}
        </select>
      </label>
      <nav aria-label="Pictures from" className="cover-refs__sources">
        {sources.map((source) => (
          <button
            aria-pressed={source.id === from}
            className="cover-refs__source"
            key={source.id}
            onClick={() => setFrom(source.id)}
            type="button"
          >
            <span>{source.name}</span>
            {source.count === undefined ? null : <span>{source.count}</span>}
          </button>
        ))}
      </nav>
      <div className="cover-refs__pictures">
        {shown.length > 0 ? (
          <div className="cover-refs__grid">
            {shown.map((url) => {
              const on = isOn?.(url) ?? false;
              return (
                <button
                  aria-label={
                    on ? "Stop using this picture" : "Use this picture"
                  }
                  aria-pressed={on}
                  className="cover-refs__tile"
                  disabled={isFull && !on}
                  key={url}
                  onClick={() => onPick(url)}
                  type="button"
                >
                  <img
                    alt=""
                    height={200}
                    loading="lazy"
                    src={url}
                    width={200}
                  />
                  {on ? <Check aria-hidden size={18} /> : null}
                </button>
              );
            })}
          </div>
        ) : (
          <p className="cover-refs__hint">
            {isLoading ? "Loading…" : "No pictures here yet."}
          </p>
        )}
      </div>
    </>
  );
}
