import { useRef, useState } from "react";
import { toast } from "sonner";
import { uploadClip } from "../io/uploadClip";
import type { ShaderProp } from "./shaderConfig";

/**
 * A shader's video (VideoTexture's `url`, the registry's "video-upload"): its
 * address, and an upload from this computer to our blob store, so the board
 * and its published copy keep playing it.
 */
export function VideoControl({
  current,
  onChange,
  prop,
}: {
  current: unknown;
  onChange: (value: unknown) => void;
  prop: ShaderProp;
}) {
  const url = typeof current === "string" ? current : "";
  const [progress, setProgress] = useState<number | null>(null);
  const file = useRef<HTMLInputElement>(null);

  const upload = async (chosen: File | undefined) => {
    if (!chosen) {
      return;
    }
    setProgress(0);
    try {
      const { url: stored } = await uploadClip(chosen, setProgress);
      onChange(stored);
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : `Couldn't upload ${chosen.name}`
      );
    } finally {
      setProgress(null);
    }
  };

  return (
    <div className="control--stacked control-image">
      <span className="control__label-row">{prop.label}</span>
      <div className="control-image__row">
        {url ? (
          <video
            aria-hidden
            className="control-image__thumb"
            height={40}
            loop
            muted
            playsInline
            src={url}
            width={40}
          />
        ) : (
          <span aria-hidden className="control-image__thumb" />
        )}
        <input
          aria-label={`${prop.label} address`}
          className="control__field"
          onChange={(e) => onChange(e.target.value)}
          onPointerDown={(e) => e.stopPropagation()}
          placeholder="https://….mp4"
          type="url"
          value={url}
        />
      </div>
      <div className="control-image__row">
        <button
          className="control__add"
          disabled={progress !== null}
          onClick={() => file.current?.click()}
          type="button"
        >
          {progress === null ? "Upload video" : `Uploading… ${progress}%`}
        </button>
        <input
          accept="video/mp4,video/webm,video/quicktime,video/x-m4v"
          className="control-image__file"
          onChange={(e) => {
            upload(e.target.files?.[0]);
            e.target.value = "";
          }}
          ref={file}
          tabIndex={-1}
          type="file"
        />
      </div>
    </div>
  );
}
