import { useRef, useState } from "react";
import { toast } from "sonner";
import { ImagePickerDialog } from "../../components/admin/ImagePickerDialog";
import { portfolioService } from "../../services/portfolioService";
import { useActiveBrand } from "../brand/ActiveBrand";
import type { ShaderProp } from "./shaderConfig";

/**
 * A shader's picture (ImageTexture's `url`, the registry's "image-upload"):
 * its address, a near full-screen picker (brand library, photos, Unsplash,
 * fal.ai, Pinterest),
 * and an upload from this computer. Every way in ends at an address of ours
 * that lasts, so the board and its published copy both keep drawing it.
 */
export function ImageControl({
  current,
  onChange,
  prop,
}: {
  current: unknown;
  onChange: (value: unknown) => void;
  prop: ShaderProp;
}) {
  const url = typeof current === "string" ? current : "";
  const doc = useActiveBrand()?.kit?.resolvedDoc ?? null;
  const [picking, setPicking] = useState(false);
  const [uploading, setUploading] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  const upload = async (chosen: File | undefined) => {
    if (!chosen) {
      return;
    }
    setUploading(true);
    try {
      const { url: stored } = await portfolioService.uploadImageFile(
        chosen,
        undefined,
        "boards/uploads"
      );
      onChange(stored);
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : `Couldn't upload ${chosen.name}`
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="control--stacked control-image">
      <span className="control__label-row">{prop.label}</span>
      <div className="control-image__row">
        {url ? (
          <img
            alt=""
            className="control-image__thumb"
            height={40}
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
          placeholder="https://…"
          type="url"
          value={url}
        />
      </div>
      <div className="control-image__row">
        <button
          aria-expanded={picking}
          className="control__add"
          onClick={() => setPicking(true)}
          type="button"
        >
          Choose image
        </button>
        <button
          className="control__add"
          disabled={uploading}
          onClick={() => file.current?.click()}
          type="button"
        >
          {uploading ? "Uploading…" : "Upload"}
        </button>
        <input
          accept="image/*"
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
      <ImagePickerDialog
        brandDoc={doc}
        current={url || null}
        onClose={() => setPicking(false)}
        onPick={onChange}
        open={picking}
      />
    </div>
  );
}
